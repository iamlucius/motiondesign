#!/usr/bin/env node
/**
 * Lyceum Studio: a local web UI for the content engine.
 *
 *   node studio/server.mjs        → http://127.0.0.1:4317
 *
 * Each button runs one of the repo's own Claude Code commands headlessly (`claude -p`), so
 * the agents in .claude/agents and the commands in .claude/commands do the work, exactly as in
 * the terminal. Progress streams to the browser. The library views read content/ directly.
 *
 * Env: PORT (default 4317), CLAUDE_BIN (default "claude").
 * Listens on 127.0.0.1 only; requests from other sites are refused.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const CONTENT = path.join(ROOT, 'content');
const PORT = Number(process.env.PORT || 4317);
const CLAUDE = process.env.CLAUDE_BIN || 'claude';

/* ── What a run may do without asking ─────────────────────────────────────
 * Runs are headless, so nobody can approve a prompt: anything not listed here is denied
 * automatically (--permission-prompts none) and the agent works around it. File edits inside
 * the repo are allowed (--permission-mode acceptEdits). Review changes with git.          */
const ALLOWED_TOOLS = [
  'Read', 'Glob', 'Grep', 'Write', 'Edit', 'MultiEdit', 'TodoWrite', 'ToolSearch',
  'WebSearch', 'WebFetch', 'Task', 'Agent', 'Skill',
  'Bash(python3 content/stats/scripts/*)',
  'Bash(python3 content/brand/kit/*)',
  'Bash(node content/brand/kit/*)',
  'Bash(ls *)', 'Bash(mkdir -p content/*)', 'Bash(cp content/*)',
];
const DENIED_TOOLS = ['AskUserQuestion', 'Bash(git push*)', 'Bash(rm *)'];
const STUDIO_PROMPT = [
  'You are running headless inside Lyceum Studio, a local web UI for this repository\'s content engine.',
  'Nobody can answer questions during the run: make sensible choices, say what you chose in your final message, and finish the task.',
  'Shell commands allowed: `python3 content/stats/scripts/…`, `python3 content/brand/kit/…`, `node content/brand/kit/…`, and `ls`, `mkdir -p content/…`, `cp content/…`.',
  'Run them from the repository root in exactly that form (no `cd`, no `&&` chains). Anything else is denied automatically; work around it instead of retrying.',
  'End with a short summary: what you made (file paths), the QA result of any render, compliance items that need a decision, and TODO placeholders still showing.',
].join(' ');

/* ── Small helpers ────────────────────────────────────────────────────── */
const exists = (p) => { try { fs.accessSync(p); return true; } catch { return false; } };
const read = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } };
const mtime = (p) => { try { return fs.statSync(p).mtimeMs; } catch { return 0; } };
const rel = (p) => path.relative(ROOT, path.resolve(ROOT, p)).split(path.sep).join('/');
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const oneLine = (s, n = 4000) => clip(String(s ?? '').replace(/\s+/g, ' ').trim(), n);

/* ── Library: what's in content/ ──────────────────────────────────────── */
function parseTable(lines, start) {
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const columns = cells(lines[start]);
  const rows = [];
  for (let i = start + 2; i < lines.length && lines[i].trim().startsWith('|'); i++) rows.push(cells(lines[i]));
  return { columns, rows };
}

function backlog() {
  const lines = read(path.join(CONTENT, 'ideas/backlog.md')).split('\n');
  const at = lines.findIndex((l, i) => /^\|\s*Rank\s*\|/i.test(l) && /^\|[-\s|:]+\|$/.test((lines[i + 1] || '').trim()));
  if (at < 0) return { columns: [], rows: [] };
  const t = parseTable(lines, at);
  const idCol = t.columns.findIndex((c) => /^id$/i.test(c));
  return {
    columns: t.columns,
    rows: t.rows.map((cells) => {
      const m = (cells[idCol] || '').match(/\[(I-\d+)\]\(([^)]+)\)/);
      return { cells, id: m ? m[1] : null, file: m ? `ideas/${m[2]}` : null };
    }),
  };
}

function carousels() {
  const dir = path.join(CONTENT, 'carousels');
  if (!exists(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !/^[._]/.test(d.name))
    .map((d) => {
      const base = path.join(dir, d.name);
      const pngDir = path.join(base, 'render/png');
      const pngs = exists(pngDir) ? fs.readdirSync(pngDir).filter((f) => /^slide-\d+\.png$/.test(f)).sort() : [];
      let qa = null;
      try {
        const q = JSON.parse(read(path.join(base, 'render/qa.json')));
        qa = { errors: q.summary?.errors ?? 0, warnings: q.summary?.warnings ?? 0, todo: q.brand_todo || [], at: q.rendered_at };
      } catch {}
      const brief = read(path.join(base, 'brief.md'));
      const hook = brief.match(/\*\*Slide 1:\*\*\s*"([^"]+)"/)?.[1] || brief.match(/^#\s+(.+)$/m)?.[1] || d.name;
      const verdict = read(path.join(base, 'compliance.md')).match(/Verdict:\s*\**([^*(\n]+?)\**\s*(\(|$)/m)?.[1]?.trim() || null;
      const files = ['brief.md', 'slides.md', 'caption.md', 'compliance.md'].filter((f) => exists(path.join(base, f)));
      const stamp = Math.max(mtime(path.join(base, 'render/qa.json')), mtime(base));
      return { slug: d.name, hook, pngs, contact: exists(path.join(base, 'render/contact-sheet.png')), qa, verdict, files, stamp };
    })
    .sort((a, b) => b.stamp - a.stamp);
}

function listMd(sub, re = /\.md$/) {
  const dir = path.join(CONTENT, sub);
  if (!exists(dir)) return [];
  return fs.readdirSync(dir).filter((f) => re.test(f) && !f.startsWith('_')).sort().reverse().map((f) => `${sub}/${f}`);
}

function commands() {
  const dir = path.join(ROOT, '.claude/commands');
  if (!exists(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort().map((f) => {
    const t = read(path.join(dir, f));
    return {
      name: f.replace(/\.md$/, ''),
      description: t.match(/^description:\s*(.+)$/m)?.[1] || '',
      hint: (t.match(/^argument-hint:\s*(.+)$/m)?.[1] || '').replace(/^"|"$/g, ''),
    };
  });
}

/* ── Health: what's installed (checked once at startup) ───────────────── */
const health = {};
function check(name, cmd, args, parse = (o) => o.trim().split('\n')[0]) {
  health[name] = { ok: null, info: 'checking…' };
  execFile(cmd, args, { cwd: ROOT, timeout: 20000 }, (err, out, errOut) => {
    health[name] = err ? { ok: false, info: oneLine(errOut || err.message, 160) } : { ok: true, info: parse(out) };
  });
}
check('claude', CLAUDE, ['--version']);
check('python', 'python3', ['-c', 'import pandas, numpy, PIL, yfinance; print("pandas, numpy, pillow, yfinance")']);
check('playwright', process.execPath, ['-e', "require('node:module').createRequire(process.argv[1])('playwright'); console.log('found')", path.join(ROOT, 'content/brand/kit/render.mjs')]);

/* ── Runs ─────────────────────────────────────────────────────────────── */
const runs = new Map(); // id → run (newest last)
let active = null;

const MODELS = ['', 'opus', 'sonnet', 'fable', 'haiku'];
const EFFORTS = ['', 'low', 'medium', 'high', 'xhigh', 'max'];
const SLUG = /^[a-z0-9][a-z0-9-]{0,80}$/;
const IDEA = /^I-\d{3,5}$/;

function plan(body) {
  const a = body || {};
  const text = (v, n) => oneLine(v, n);
  switch (a.action) {
    case 'trends':
      return { label: 'Trend scan', prompt: `/trend-scan ${text(a.focus, 200)}`.trim() };
    case 'ideas': {
      const n = Math.min(20, Math.max(1, parseInt(a.n, 10) || 10));
      const focus = text(a.focus, 200);
      return { label: `Ideas ×${n}${focus ? ` · ${clip(focus, 30)}` : ''}`, prompt: `/idea-batch ${n}${focus ? ` focus: ${focus}` : ''}` };
    }
    case 'carousel': {
      const target = IDEA.test(a.idea || '') ? a.idea : text(a.topic, 300);
      if (!target) throw new Error('Pick an idea from the backlog or type a topic.');
      return { label: `Carousel · ${clip(target, 40)}`, prompt: `/new-carousel ${target}` };
    }
    case 'revise': {
      if (!SLUG.test(a.slug || '') || !exists(path.join(CONTENT, 'carousels', a.slug))) throw new Error('Unknown carousel.');
      const fb = String(a.feedback || '').trim().slice(0, 3000);
      if (!fb) throw new Error('Say what to change.');
      return {
        label: `Revise · ${a.slug}`,
        prompt: `Revise the carousel in content/carousels/${a.slug}/ using this feedback:\n\n"""\n${fb}\n"""\n\n` +
          'Follow .claude/agents/carousel-builder.md and content/brand/LYCEUM_STYLE.md. Numbers stay as {{key}} from the findings JSON ' +
          '(if a new number is needed, add it to the stats script and rerun it). Update slides.md and caption.md to match, re-render with ' +
          `\`node content/brand/kit/render.mjs content/carousels/${a.slug}/render/slides.html\` until QA has 0 errors, look at every changed PNG, ` +
          'then re-check the changes against .claude/agents/compliance-checker.md and update compliance.md.',
      };
    }
    case 'custom': {
      const p = String(a.prompt || '').trim().slice(0, 6000);
      if (!p) throw new Error('Type a request or a /command.');
      return { label: clip(p.split('\n')[0], 48), prompt: p };
    }
    case 'reply': {
      const parent = runs.get(a.parent);
      if (!parent?.session) throw new Error('That run has no session to continue.');
      const p = String(a.prompt || '').trim().slice(0, 6000);
      if (!p) throw new Error('Type a reply.');
      return { label: `↳ ${clip(parent.label.replace(/^↳ /, ''), 40)}`, prompt: p, resume: parent.session, parent: parent.id };
    }
    case 'render': {
      if (!SLUG.test(a.slug || '')) throw new Error('Unknown carousel.');
      const html = `content/carousels/${a.slug}/render/slides.html`;
      if (!exists(path.join(ROOT, html))) throw new Error(`No ${html} yet.`);
      return { label: `Render · ${a.slug}`, render: html, slug: a.slug };
    }
    default:
      throw new Error('Unknown action.');
  }
}

function startRun(body) {
  if (active && active.status === 'running') {
    const e = new Error(`"${active.label}" is still running. Stop it or wait until it ends.`);
    e.status = 409;
    throw e;
  }
  const p = plan(body);
  const run = {
    id: crypto.randomUUID().slice(0, 8), label: p.label, action: body.action, prompt: p.prompt || null,
    parent: p.parent || null, status: 'running', started: Date.now(), ended: null,
    session: null, cost: null, events: [], clients: new Set(), tools: new Map(), files: new Set(), proc: null,
  };
  runs.set(run.id, run);
  while (runs.size > 40) runs.delete(runs.keys().next().value);
  active = run;

  if (p.render) {
    emit(run, { kind: 'init', text: `node content/brand/kit/render.mjs ${p.render}` });
    run.proc = spawn(process.execPath, ['content/brand/kit/render.mjs', p.render], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    lines(run.proc.stdout, (l) => emit(run, { kind: 'log', text: l }));
    lines(run.proc.stderr, (l) => emit(run, { kind: 'log', text: l, error: true }));
    run.proc.on('close', (code) => {
      if (run.status !== 'running') return;
      const last = run.events.filter((e) => e.kind === 'log').at(-1)?.text || '';
      run.files.add(`carousels/${p.slug}`);
      emit(run, { kind: 'result', ok: code === 0, text: code === 0 ? last : `Render failed (exit ${code}). ${last}` });
      finish(run, code === 0 ? 'done' : 'failed');
    });
    run.proc.on('error', (err) => { emit(run, { kind: 'result', ok: false, text: err.message }); finish(run, 'failed'); });
    return run;
  }

  const model = MODELS.includes(body.model) ? body.model : '';
  const effort = EFFORTS.includes(body.effort) ? body.effort : '';
  const budget = Number(body.budget) > 0 ? Math.min(200, Number(body.budget)) : 0;
  // The prompt goes first, right after -p: --allowedTools takes a list and would swallow anything after it.
  // A leading "-" would read as an option and a bare word (e.g. "update") as a CLI subcommand, so pad them.
  const prompt = /^-/.test(p.prompt) ? ` ${p.prompt}` : !/\s/.test(p.prompt) && !p.prompt.startsWith('/') ? `${p.prompt}.` : p.prompt;
  const args = [
    '-p', prompt,
    '--output-format', 'stream-json', '--verbose', '--forward-subagent-text',
    '--permission-mode', 'acceptEdits', '--permission-prompts', 'none',
    '--append-system-prompt', STUDIO_PROMPT,
    '--name', `Studio · ${run.label}`,
    ...(p.resume ? ['--resume', p.resume] : []),
    ...(model ? ['--model', model] : []),
    ...(effort ? ['--effort', effort] : []),
    ...(budget ? ['--max-budget-usd', String(budget)] : []),
    '--disallowedTools', DENIED_TOOLS.join(','),
    '--allowedTools', ALLOWED_TOOLS.join(','),
  ];
  emit(run, { kind: 'start', text: p.prompt, model: model || 'default', effort: effort || 'default', budget: budget || null });
  try {
    run.proc = spawn(CLAUDE, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], env: process.env });
  } catch (err) {
    emit(run, { kind: 'result', ok: false, text: `Couldn't start Claude Code (${err.message}).` });
    finish(run, 'failed');
    return run;
  }
  lines(run.proc.stdout, (l) => onMessage(run, l));
  lines(run.proc.stderr, (l) => l.trim() && emit(run, { kind: 'log', text: l, error: true }));
  run.proc.on('error', (err) => {
    const hint = err.code === 'ENOENT' ? ` "${CLAUDE}" isn't on your PATH: install Claude Code, or set CLAUDE_BIN.` : '';
    emit(run, { kind: 'result', ok: false, text: `Couldn't start Claude Code: ${err.message}.${hint}` });
    finish(run, 'failed');
  });
  run.proc.on('close', (code, signal) => {
    if (run.status !== 'running') return;
    const res = run.events.findLast((e) => e.kind === 'result');
    if (!res) emit(run, { kind: 'result', ok: false, text: signal ? `Stopped (${signal}).` : `Claude Code exited with code ${code} before finishing.` });
    finish(run, res?.ok ? 'done' : 'failed');
  });
  return run;
}

function stopRun(run) {
  if (run.status !== 'running' || !run.proc) return;
  run.status = 'stopping';
  run.proc.kill('SIGTERM');
  setTimeout(() => run.proc.exitCode === null && run.proc.kill('SIGKILL'), 5000).unref();
  run.proc.once('close', () => { emit(run, { kind: 'result', ok: false, text: 'Stopped. Files written so far are kept.' }); finish(run, 'stopped', true); });
}

function finish(run, status, force = false) {
  if (run.ended && !force) return;
  run.status = status;
  run.ended = Date.now();
  if (run.files.size) emit(run, { kind: 'files', files: [...run.files].sort() });
  emit(run, { kind: 'end', status, cost: run.cost, ms: run.ended - run.started, session: run.session });
  for (const res of run.clients) res.end();
  run.clients.clear();
  if (active === run) active = null;
}

function lines(stream, fn) {
  let buf = '';
  stream.setEncoding('utf8');
  stream.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); if (l) fn(l); }
  });
  stream.on('end', () => buf && fn(buf));
}

function emit(run, ev) {
  ev.seq = run.events.length;
  ev.t = Date.now() - run.started;
  if (run.events.length < 8000) run.events.push(ev);
  const data = `id: ${ev.seq}\ndata: ${JSON.stringify(ev)}\n\n`;
  for (const res of run.clients) res.write(data);
}

/* Turn Claude Code's stream-json messages into a few simple event kinds for the page. */
function onMessage(run, line) {
  let m;
  try { m = JSON.parse(line); } catch { return emit(run, { kind: 'log', text: line }); }
  const agent = m.parent_tool_use_id ? run.tools.get(m.parent_tool_use_id)?.agent || 'subagent' : null;
  if (m.type === 'system') {
    if (m.subtype === 'init') {
      run.session = m.session_id;
      emit(run, { kind: 'init', session: m.session_id, model: m.model, agents: (m.agents || []).length, text: `Session ${m.session_id} · ${m.model}` });
    } else if (m.subtype === 'api_retry') {
      emit(run, { kind: 'log', text: `API retry ${m.attempt}/${m.max_retries} (${m.error_status ?? ''} ${m.error ?? ''})`.trim(), error: true });
    } else if (m.subtype === 'compact_boundary') {
      emit(run, { kind: 'log', text: 'Context compacted.' });
    }
  } else if (m.type === 'assistant') {
    for (const b of m.message?.content || []) {
      if (b.type === 'text' && b.text?.trim()) emit(run, { kind: 'text', text: b.text, agent });
      if (b.type === 'tool_use') {
        const sub = b.name === 'Task' || b.name === 'Agent' ? b.input?.subagent_type || 'agent' : null;
        run.tools.set(b.id, { name: b.name, agent: sub || agent });
        if ((b.name === 'Write' || b.name === 'Edit' || b.name === 'MultiEdit') && b.input?.file_path) {
          const r = rel(b.input.file_path);
          if (r.startsWith('content/')) run.files.add(r.slice(8));
        }
        const cmd = b.name === 'Bash' ? String(b.input?.command || '') : '';
        const rendered = cmd.match(/render\.mjs\s+content\/carousels\/([a-z0-9-]+)\//);
        if (rendered) run.files.add(`carousels/${rendered[1]}`);
        emit(run, { kind: 'tool', id: b.id, name: b.name, summary: summarize(b.name, b.input || {}), agent, spawns: sub });
      }
    }
  } else if (m.type === 'user') {
    const content = Array.isArray(m.message?.content) ? m.message.content : [];
    for (const b of content) {
      if (b.type !== 'tool_result') continue;
      const text = typeof b.content === 'string' ? b.content : (b.content || []).map((c) => c.text || (c.type === 'image' ? '[image]' : '')).join('\n');
      const tool = run.tools.get(b.tool_use_id);
      emit(run, { kind: 'tool_result', id: b.tool_use_id, error: !!b.is_error, text: clip(text, 1500), name: tool?.name, refresh: !!tool && /^(Write|Edit|MultiEdit|Bash)$/.test(tool.name) });
    }
  } else if (m.type === 'result') {
    run.cost = typeof m.total_cost_usd === 'number' ? m.total_cost_usd : null;
    run.session = m.session_id || run.session;
    emit(run, {
      kind: 'result', ok: !m.is_error, text: m.result || (m.is_error ? `Ended with ${m.subtype}.` : ''),
      cost: run.cost, turns: m.num_turns, ms: m.duration_ms,
      denials: (m.permission_denials || []).map((d) => `${d.tool_name}: ${summarize(d.tool_name, d.tool_input || {})}`),
      login: m.api_error_status === 401 || /\/login|not logged in/i.test(m.result || ''),
    });
  }
}

function summarize(name, i) {
  switch (name) {
    case 'Bash': return oneLine(i.command, 300);
    case 'Read': case 'Write': case 'Edit': case 'MultiEdit': return i.file_path ? rel(i.file_path) : '';
    case 'Glob': return oneLine(i.pattern, 200);
    case 'Grep': return oneLine(`${i.pattern}${i.path ? `  in ${rel(i.path)}` : ''}`, 200);
    case 'WebSearch': return oneLine(i.query, 200);
    case 'WebFetch': return oneLine(i.url, 200);
    case 'Task': case 'Agent': return oneLine(`${i.subagent_type || 'agent'}: ${i.description || ''}`, 200);
    case 'Skill': return oneLine(i.skill || i.command || '', 120);
    case 'TodoWrite': return (i.todos || []).map((t) => `${t.status === 'completed' ? '✓' : t.status === 'in_progress' ? '→' : '·'} ${t.content}`).join('   ');
    default: return oneLine(JSON.stringify(i), 160);
  }
}

const brief = (r) => ({
  id: r.id, label: r.label, action: r.action, status: r.status, started: r.started, ended: r.ended,
  cost: r.cost, session: r.session, parent: r.parent,
});

/* ── HTTP ─────────────────────────────────────────────────────────────── */
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.md': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};
const UI = { '/': 'index.html', '/app.js': 'app.js', '/studio.css': 'studio.css' };
const LOCAL = /^(127\.0\.0\.1|localhost)(:\d+)?$/;

function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
}

function sendFile(res, file, extra = {}) {
  const type = TYPES[path.extname(file).toLowerCase()];
  if (!type || !exists(file) || !fs.statSync(file).isFile()) return send(res, 404, { error: 'Not found' });
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', ...extra });
  fs.createReadStream(file).pipe(res);
}

function body(req) {
  return new Promise((resolve, reject) => {
    let s = '';
    req.setEncoding('utf8');
    req.on('data', (d) => { s += d; if (s.length > 64 * 1024) { reject(new Error('Too large')); req.destroy(); } });
    req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch { reject(new Error('Bad JSON')); } });
  });
}

const server = http.createServer(async (req, res) => {
  // Local use only: refuse other hosts (DNS rebinding) and cross-site writes.
  if (!LOCAL.test(req.headers.host || '')) return send(res, 403, { error: 'Local use only' });
  const url = new URL(req.url, 'http://localhost');
  const p = decodeURIComponent(url.pathname);
  if (req.method === 'POST') {
    const origin = req.headers.origin;
    if ((origin && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) || !/^application\/json\b/.test(req.headers['content-type'] || '')) {
      return send(res, 403, { error: 'Cross-site request refused' });
    }
  }
  try {
    if (req.method === 'GET' && UI[p]) {
      return sendFile(res, path.join(HERE, UI[p]), {
        'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'",
      });
    }
    if (req.method === 'GET' && p.startsWith('/files/')) {
      const file = path.resolve(CONTENT, '.' + p.slice('/files'.length));
      if (!file.startsWith(CONTENT + path.sep)) return send(res, 403, { error: 'Outside content/' });
      return sendFile(res, file, { 'Content-Security-Policy': 'sandbox; default-src \'none\'; style-src \'unsafe-inline\'; img-src \'self\'' });
    }
    if (req.method === 'GET' && p === '/api/state') {
      return send(res, 200, {
        backlog: backlog(), carousels: carousels(), trends: listMd('trends', /_trend-report\.md$/),
        plans: listMd('plans'), commands: commands(), health,
        runs: [...runs.values()].reverse().map(brief), active: active?.id || null,
      });
    }
    const ev = p.match(/^\/api\/runs\/([\w-]+)\/events$/);
    if (req.method === 'GET' && ev) {
      const run = runs.get(ev[1]);
      if (!run) return send(res, 404, { error: 'No such run' });
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      const from = Number(req.headers['last-event-id'] ?? -1) + 1;
      for (const e of run.events.slice(from)) res.write(`id: ${e.seq}\ndata: ${JSON.stringify(e)}\n\n`);
      if (run.status === 'running' || run.status === 'stopping') {
        run.clients.add(res);
        const ping = setInterval(() => res.write(': ping\n\n'), 15000);
        req.on('close', () => { clearInterval(ping); run.clients.delete(res); });
      } else res.end();
      return;
    }
    if (req.method === 'POST' && p === '/api/runs') {
      const run = startRun(await body(req));
      return send(res, 201, brief(run));
    }
    const stop = p.match(/^\/api\/runs\/([\w-]+)\/stop$/);
    if (req.method === 'POST' && stop) {
      const run = runs.get(stop[1]);
      if (!run) return send(res, 404, { error: 'No such run' });
      stopRun(run);
      return send(res, 200, brief(run));
    }
    return send(res, 404, { error: 'Not found' });
  } catch (err) {
    return send(res, err.status || 400, { error: err.message });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Lyceum Studio → http://127.0.0.1:${PORT}`);
  console.log(`Runs use "${CLAUDE}" (your Claude Code login) in ${ROOT}`);
});
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    for (const r of runs.values()) if (r.proc && r.status === 'running') r.proc.kill('SIGTERM');
    process.exit(0);
  });
}
