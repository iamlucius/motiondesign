// Lyceum Studio front end. Plain ES module, no build step. Talks to studio/server.mjs.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const plain = (s) => String(s ?? '').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();

let state = { backlog: { columns: [], rows: [] }, carousels: [], trends: [], plans: [], commands: [], runs: [], health: {}, active: null };
let current = null; // run shown in the console
let runInfo = null;
let es = null;
let shownTrend = null;
let refreshTimer = null;
const KIND = { trends: 'Trend scan', ideas: 'Ideas', carousel: 'Carousel', revise: 'Revision', custom: 'Request', reply: 'Follow-up', render: 'Render' };

/* ── Server ───────────────────────────────────────────────────────────── */
async function api(path, body) {
  const init = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  const res = await fetch(path, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}
const fileUrl = (p) => '/files/' + p.split('/').map(encodeURIComponent).join('/');
async function fileText(p) {
  const res = await fetch(fileUrl(p));
  if (!res.ok) throw new Error(`Couldn't open ${p}`);
  return res.text();
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 7000);
}
const dur = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
};
const ago = (t) => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};
const usd = (c) => (c == null ? '' : `≈ $${c.toFixed(2)}`);

/* ── Markdown (escaped first; only http(s) links and content/ files become links) ─ */
function resolve(base, u) {
  if (u.startsWith('content/')) return u.slice(8);
  const out = [];
  for (const part of [...(base ? base.split('/') : []), ...u.split('/')]) {
    if (part === '..') out.pop();
    else if (part && part !== '.') out.push(part);
  }
  return out.join('/');
}
function link(text, url, base) {
  const u = url.replace(/&amp;/g, '&');
  if (/^https?:\/\//i.test(u)) return `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
  if (/^[\w./-]+\.(md|png|svg)$/i.test(u)) return `<a href="#" data-doc="${esc(resolve(base, u))}">${text}</a>`;
  return text;
}
function inline(s, base = '') {
  const codes = [];
  let h = esc(s).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  h = h
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => link(t, u, base))
    .replace(/\*\*([^*]+?)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(>])[*_]([^*_\s][^*_]*?)[*_](?=$|[\s).,;:!?<])/g, '$1<i>$2</i>');
  return h.replace(/\u0000(\d+)\u0000/g, (_, i) => {
    const c = codes[i];
    return /^content\/[\w./-]+\.md$/.test(c) ? `<a href="#" data-doc="${c.slice(8)}"><code>${c}</code></a>` : `<code>${c}</code>`;
  });
}
function table(rows, base) {
  const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const sep = rows[1] && /^[\s|:-]+$/.test(rows[1]);
  const head = sep ? cells(rows[0]) : null;
  const body = rows.slice(sep ? 2 : 0).map(cells);
  return `<div class="tablewrap"><table>${head ? `<thead><tr>${head.map((c) => `<th>${inline(c, base)}</th>`).join('')}</tr></thead>` : ''}<tbody>${body
    .map((r) => `<tr>${r.map((c) => `<td>${inline(c, base)}</td>`).join('')}</tr>`)
    .join('')}</tbody></table></div>`;
}
const BLOCK = /^(```|#{1,4}\s|\s*\||>|\s*([-*]|\d+\.)\s|\s*(---|\*\*\*)\s*$)/;
function md(src, base = '') {
  let text = String(src ?? '').replace(/\r/g, '');
  let html = '';
  const fm = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (fm) {
    html += `<div class="fm">${fm[1].split('\n').map((l) => {
      const i = l.indexOf(':');
      return i > 0 ? `<b>${esc(l.slice(0, i))}</b>: ${inline(l.slice(i + 1).trim(), base)}` : esc(l);
    }).join('<br>')}</div>`;
    text = text.slice(fm[0].length);
  }
  const L = text.split('\n');
  for (let i = 0; i < L.length;) {
    const l = L[i];
    let m;
    if (/^```/.test(l)) {
      const buf = [];
      for (i++; i < L.length && !/^```/.test(L[i]); i++) buf.push(L[i]);
      i++;
      html += `<pre><code>${esc(buf.join('\n'))}</code></pre>`;
    } else if ((m = l.match(/^(#{1,4})\s+(.*)$/))) {
      html += `<h${m[1].length}>${inline(m[2], base)}</h${m[1].length}>`;
      i++;
    } else if (/^\s*\|/.test(l)) {
      const rows = [];
      while (i < L.length && /^\s*\|/.test(L[i])) rows.push(L[i++]);
      html += table(rows, base);
    } else if (/^\s*(---|\*\*\*)\s*$/.test(l)) {
      html += '<hr>';
      i++;
    } else if (/^>/.test(l)) {
      const buf = [];
      while (i < L.length && /^>/.test(L[i])) buf.push(L[i++].replace(/^>\s?/, ''));
      html += `<blockquote>${md(buf.join('\n'), base)}</blockquote>`;
    } else if ((m = l.match(/^\s*([-*]|\d+\.)\s+/))) {
      const ordered = /\d/.test(m[1]);
      const items = [];
      while (i < L.length && /^\s*([-*]|\d+\.)\s+/.test(L[i])) {
        let item = L[i++].replace(/^\s*([-*]|\d+\.)\s+/, '');
        while (i < L.length && /^\s{2,}\S/.test(L[i]) && !/^\s*([-*]|\d+\.)\s+/.test(L[i])) item += ' ' + L[i++].trim();
        items.push(item);
      }
      const tag = ordered ? 'ol' : 'ul';
      html += `<${tag}>${items.map((x) => `<li>${inline(x, base)}</li>`).join('')}</${tag}>`;
    } else if (!l.trim()) {
      i++;
    } else {
      const buf = [L[i++]];
      while (i < L.length && L[i].trim() && !BLOCK.test(L[i])) buf.push(L[i++]);
      html += `<p>${buf.map((x) => inline(x, base)).join('<br>')}</p>`; // agent-written docs mean their line breaks
    }
  }
  return html;
}

/* ── Library ──────────────────────────────────────────────────────────── */
async function load() {
  try {
    state = await api('/api/state');
  } catch (e) {
    toast(`Can't reach the studio server (${e.message}). Is \`node studio/server.mjs\` still running?`);
    return;
  }
  renderHealth();
  renderRuns();
  renderSelects();
  renderCarousels();
  renderBacklog();
  renderTrends();
  setBusy(!!state.active);
  if (state.active && current !== state.active) attach(state.active);
  else if (current) {
    const fresh = state.runs.find((r) => r.id === current);
    if (fresh && runInfo?.status !== 'running') runInfo = fresh;
    renderRunHead();
  }
  if (Object.values(state.health).some((h) => h.ok === null)) setTimeout(load, 2500);
}
function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(load, 2000);
}
function setBusy(busy) {
  for (const b of $$('.side form .go')) {
    b.disabled = busy;
    b.title = busy ? 'A run is in progress. Wait for it or stop it.' : '';
  }
}

function renderHealth() {
  const names = { claude: 'Claude Code', python: 'Python', playwright: 'Playwright' };
  $('#health').innerHTML = Object.entries(state.health)
    .map(([k, v]) => `<span class="${v.ok ? 'ok' : v.ok === false ? 'bad' : ''}" title="${esc(v.info)}">${names[k] || k}</span>`)
    .join('');
}

function renderRuns() {
  $('#runs').innerHTML = state.runs.length
    ? state.runs.map((r) => `<li class="${r.id === current ? 'on' : ''}"><button data-run="${r.id}"><span class="sd ${r.status}"></span><span class="rl">${esc(r.label)}</span><span class="rm">${r.cost != null ? `$${r.cost.toFixed(2)} · ` : ''}${ago(r.started)}</span></button></li>`).join('')
    : '<li class="empty">Nothing yet.</li>';
}

function col(name) {
  return state.backlog.columns.findIndex((c) => name.test(c));
}
function renderSelects() {
  const idea = $('[data-form=carousel] select[name=idea]');
  const keep = idea.value;
  const [iRank, iTitle, iFormat, iStatus] = [/^rank$/i, /^(idea|title)$/i, /^format$/i, /^status$/i].map(col);
  idea.innerHTML = '<option value="">Choose an idea…</option>' + state.backlog.rows.filter((r) => r.id).map((r) => {
    const status = iStatus >= 0 ? plain(r.cells[iStatus]) : '';
    const extra = [iFormat >= 0 ? plain(r.cells[iFormat]) : '', status && status !== 'idea' ? status : ''].filter(Boolean).join(', ');
    return `<option value="${esc(r.id)}">${iRank >= 0 ? esc(plain(r.cells[iRank])) + '. ' : ''}${esc(r.id)} · ${esc(plain(r.cells[iTitle]))}${extra ? ` (${esc(extra)})` : ''}</option>`;
  }).join('');
  idea.value = keep;

  const slug = $('[data-form=revise] select[name=slug]');
  const keepSlug = slug.value;
  slug.innerHTML = state.carousels.length
    ? state.carousels.map((c) => `<option value="${esc(c.slug)}">${esc(c.slug)}</option>`).join('')
    : '<option value="">No carousels yet</option>';
  if (keepSlug) slug.value = keepSlug;

  $('#cmdChips').innerHTML = state.commands.map((c) => `<button type="button" data-cmd="/${esc(c.name)}" title="${esc(c.description)}${c.hint ? ` · ${esc(c.hint)}` : ''}">/${esc(c.name)}</button>`).join('');
}

function qaTags(c) {
  const t = [];
  if (c.qa) {
    t.push(c.qa.errors ? `<span class="tag bad">${c.qa.errors} QA errors</span>` : '<span class="tag good">QA clean</span>');
    if (c.qa.todo.length) t.push(`<span class="tag warn" title="Fill these in content/brand/PLACEHOLDERS.md">to fill: ${esc(c.qa.todo.join(', '))}</span>`);
  } else t.push('<span class="tag">not rendered</span>');
  if (c.verdict) t.push(`<span class="tag ${/^clear$/i.test(c.verdict) ? 'good' : /rewrite/i.test(c.verdict) ? 'bad' : 'warn'}">compliance: ${esc(c.verdict.toLowerCase())}</span>`);
  if (c.pngs.length) t.push(`<span class="tag">${c.pngs.length} slides</span>`);
  return t.join('');
}
function renderCarousels() {
  $('#carousels').innerHTML = state.carousels.length
    ? state.carousels.map((c) => {
        const v = `?v=${Math.round(c.stamp)}`;
        const img = c.contact ? fileUrl(`carousels/${c.slug}/render/contact-sheet.png`) + v : c.pngs[0] ? fileUrl(`carousels/${c.slug}/render/png/${c.pngs[0]}`) + v : null;
        return `<button class="card" data-carousel="${esc(c.slug)}">${img ? `<img src="${img}" alt="" loading="lazy">` : '<div class="ph">not rendered yet</div>'}<div class="cb"><div class="slug">${esc(c.slug)}</div><div class="hook">${esc(c.hook)}</div><div class="tags">${qaTags(c)}</div></div></button>`;
      }).join('')
    : '<p class="empty-note">No carousels yet. Pick an idea in <b>New → Carousel</b>.</p>';
}

function renderBacklog() {
  const { columns, rows } = state.backlog;
  if (!rows.length) {
    $('#backlog').innerHTML = '<p class="empty-note">The backlog is empty. Generate some ideas first.</p>';
    return;
  }
  const idCol = col(/^id$/i);
  $('#backlog').innerHTML = `<table><thead><tr>${columns.map((c) => `<th>${esc(c)}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map((r) => `<tr>${r.cells.map((c, i) =>
    i === idCol && r.id ? `<td><button class="link" data-doc="${esc(r.file)}">${esc(r.id)}</button></td>` : `<td class="${/^[\d./–-]+$/.test(plain(c)) ? 'num' : ''}">${inline(c, 'ideas')}</td>`,
  ).join('')}<td>${r.id ? `<button class="ghost" type="button" data-build="${esc(r.id)}">Build</button>` : ''}</td></tr>`).join('')}</tbody></table>`;
}

function renderTrends() {
  $('#trendList').innerHTML = state.trends.map((t) => `<button type="button" data-trend="${esc(t)}" class="${t === shownTrend ? 'on' : ''}">${esc(t.match(/\d{4}-\d{2}-\d{2}/)?.[0] || t)}</button>`).join('');
  if (!state.trends.length) $('#trend').innerHTML = '<p class="empty-note">No trend reports yet. Run <b>New → Trends</b>.</p>';
  else if (!shownTrend || !state.trends.includes(shownTrend)) showTrend(state.trends[0]);
}
async function showTrend(p) {
  shownTrend = p;
  $$('#trendList button').forEach((b) => b.classList.toggle('on', b.dataset.trend === p));
  try {
    $('#trend').innerHTML = md(await fileText(p), 'trends');
  } catch (e) {
    toast(e.message);
  }
}

/* ── Runs: start, follow, stop, reply ────────────────────────────────── */
async function start(body) {
  try {
    const run = await api('/api/runs', { ...body, model: $('#model').value, effort: $('#effort').value, budget: $('#budget').value });
    state.runs.unshift(run);
    setBusy(true);
    attach(run.id);
    closeViewer();
    renderRuns();
  } catch (e) {
    toast(e.message);
  }
}

function attach(id) {
  if (es) es.close();
  es = null;
  current = id;
  runInfo = { ...(state.runs.find((r) => r.id === id) || { id, label: '…', status: 'running', started: Date.now() }) };
  $('#console').hidden = false;
  $('#log').innerHTML = '';
  $('#reply').hidden = true;
  renderRunHead();
  renderRuns();
  es = new EventSource(`/api/runs/${id}/events`);
  es.onmessage = (e) => onEvent(JSON.parse(e.data));
  es.onerror = () => { if (runInfo?.status !== 'running') { es?.close(); es = null; } };
  $('#console').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderRunHead() {
  const r = runInfo;
  if (!r) return;
  $('#runLabel').textContent = r.label;
  $('#runKind').textContent = KIND[r.action] || 'Run';
  const st = $('#runStatus');
  st.className = `pill ${r.status}`;
  st.textContent = r.status;
  $('#runTime').textContent = r.started ? dur((r.ended || Date.now()) - r.started) : '';
  $('#runCost').textContent = usd(r.cost);
  $('#stop').hidden = r.status !== 'running';
}
setInterval(() => runInfo?.status === 'running' && renderRunHead(), 1000);

const who = (agent, main = '') => (agent ? `<span class="who">${esc(agent)}</span>` : main ? `<span class="who main">${main}</span>` : '<span></span>');

function onEvent(ev) {
  const log = $('#log');
  const stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 60;
  const add = (html) => log.insertAdjacentHTML('beforeend', html);
  switch (ev.kind) {
    case 'start':
      add(`<div class="ev-start"><div class="prompt">${esc(ev.text)}</div><div class="ev-faint">model: ${esc(ev.model)} · effort: ${esc(ev.effort)}${ev.budget ? ` · stops at $${esc(ev.budget)}` : ''}</div></div>`);
      break;
    case 'init':
      add(`<div class="ev-faint">${esc(ev.text)}${ev.agents ? ` · ${ev.agents} agents available` : ''}</div>`);
      break;
    case 'log':
      add(`<div class="ev-faint ${ev.error ? 'err' : ''}">${esc(ev.text)}</div>`);
      break;
    case 'text':
      add(`<div class="ev-text">${who(ev.agent, 'claude')}<div class="md">${md(ev.text)}</div></div>`);
      break;
    case 'tool':
      add(`<div class="tool ${ev.spawns ? 'spawn' : ''}" data-tool="${esc(ev.id)}">${who(ev.agent)}<span class="tn">${ev.spawns ? `→ ${esc(ev.spawns)}` : esc(ev.name)}</span><span class="ts">${esc(ev.spawns ? ev.summary.replace(/^[^:]+:\s*/, '') : ev.summary)}</span><span class="st">…</span></div>`);
      break;
    case 'tool_result': {
      const row = log.querySelector(`[data-tool="${CSS.escape(ev.id)}"]`);
      if (row) {
        row.classList.add(ev.error ? 'err' : 'ok');
        row.querySelector('.st').textContent = ev.error ? '✕' : '✓';
        row.dataset.result = ev.text || '(no output)';
      }
      if (ev.refresh) scheduleRefresh();
      break;
    }
    case 'result':
      if (ev.cost != null) runInfo.cost = ev.cost;
      add(`<div class="result ${ev.ok ? '' : 'bad'}"><div class="rmeta">${ev.ok ? 'Finished' : 'Did not finish'}${ev.turns ? ` · ${ev.turns} turns` : ''}${ev.ms ? ` · ${dur(ev.ms)}` : ''}${ev.cost != null ? ` · ${usd(ev.cost)}` : ''}</div><div class="md">${md(ev.text || '')}</div>${
        ev.login ? '<p class="login">Claude Code isn\'t signed in on this computer. Open a terminal in the repo, run <code>claude</code>, type <code>/login</code>, then try again.</p>' : ''}${
        ev.denials?.length ? `<div class="denied">Blocked (not on the studio's allowlist):<br>${ev.denials.map(esc).join('<br>')}</div>` : ''}</div>`);
      break;
    case 'files': {
      const seen = new Set();
      const btns = ev.files.map((f) => {
        if (f.startsWith('carousels/')) {
          const slug = f.split('/')[1];
          if (seen.has(slug)) return '';
          seen.add(slug);
          return `<button type="button" data-carousel="${esc(slug)}">carousel: ${esc(slug)}</button>`;
        }
        return /\.md$/.test(f) ? `<button type="button" data-doc="${esc(f)}">${esc(f)}</button>` : `<button type="button" disabled>${esc(f)}</button>`;
      }).join('');
      add(`<div class="files chips"><span class="label">Changed</span>${btns}</div>`);
      break;
    }
    case 'end':
      Object.assign(runInfo, { status: ev.status, cost: ev.cost ?? runInfo.cost, ended: (runInfo.started || Date.now()) + (ev.ms || 0), session: ev.session });
      es?.close();
      es = null;
      renderRunHead();
      $('#reply').hidden = !ev.session;
      if (document.hidden) document.title = `${ev.status === 'done' ? '✓' : '✕'} ${runInfo.label} · Lyceum Studio`;
      load();
      break;
  }
  if (stick) log.scrollTop = log.scrollHeight;
}

function toggleTool(row) {
  const open = row.querySelector('pre');
  if (open) {
    open.remove();
    row.classList.remove('open');
    return;
  }
  if (!row.dataset.result) return;
  row.classList.add('open');
  row.insertAdjacentHTML('beforeend', `<pre>${esc(row.dataset.result)}</pre>`);
}

/* ── Viewer ───────────────────────────────────────────────────────────── */
function openViewer(kicker, title, actions, body) {
  $('#vKicker').textContent = kicker;
  $('#vTitle').textContent = title;
  $('#vActions').innerHTML = actions;
  $('#vBody').innerHTML = body;
  $('#viewer').hidden = false;
}
function closeViewer() {
  $('#viewer').hidden = true;
}

async function openDoc(p) {
  const base = p.split('/').slice(0, -1).join('/');
  if (/\.(png|svg)$/i.test(p)) return openViewer(base, p.split('/').pop(), '', `<img src="${fileUrl(p)}" alt="" style="max-width:100%">`);
  try {
    const text = await fileText(p);
    const idea = p.match(/ideas\/(I-\d+)_/);
    openViewer(base || 'content', p.split('/').pop(), idea ? `<button class="go small" type="button" data-build="${esc(idea[1])}">Build carousel</button>` : '', `<article class="md">${md(text, base)}</article>`);
  } catch (e) {
    toast(e.message);
  }
}

async function openCarousel(slug) {
  const c = state.carousels.find((x) => x.slug === slug);
  if (!c) return toast(`No carousel "${slug}" yet. Try Refresh.`);
  let qa = null;
  try { qa = JSON.parse(await fileText(`carousels/${slug}/render/qa.json`)); } catch {}
  const v = `?v=${Math.round(c.stamp)}`;
  const strip = c.pngs.length
    ? `<div class="strip">${c.pngs.map((p) => `<a href="${fileUrl(`carousels/${slug}/render/png/${p}`)}${v}" target="_blank" rel="noopener"><img src="${fileUrl(`carousels/${slug}/render/png/${p}`)}${v}" alt="${esc(p)}" loading="lazy"></a>`).join('')}</div>`
    : '<p class="empty-note">Not rendered yet.</p>';
  const issues = qa
    ? `<div class="qa"><div>QA · ${qa.summary.errors} errors · ${qa.summary.warnings} warnings · rendered ${esc(new Date(qa.rendered_at).toLocaleString())}</div>${qa.issues.filter((i) => i.level !== 'info').map((i) => `<div class="${i.level === 'error' ? 'error' : 'warn'}">slide ${String(i.slide).padStart(2, '0')} · ${esc(i.type)} · ${esc(i.msg)}</div>`).join('')}</div>`
    : '';
  const order = ['caption.md', 'compliance.md', 'brief.md', 'slides.md'].filter((f) => c.files.includes(f));
  const tabs = order.map((f, i) => `<button type="button" data-cdoc="${slug}/${f}" class="${i ? '' : 'on'}">${f.replace('.md', '')}</button>`).join('');
  openViewer('Carousel', c.hook,
    `<button class="ghost" type="button" data-render="${esc(slug)}">Re-render</button><button class="ghost" type="button" data-revise="${esc(slug)}">Revise…</button>`,
    `${strip}${issues}${tabs ? `<nav class="tabs" id="cTabs">${tabs}</nav><article class="md doc" id="cDoc"></article>` : ''}`);
  if (order[0]) showCarouselDoc(`${slug}/${order[0]}`);
}
async function showCarouselDoc(key) {
  $$('#cTabs button').forEach((b) => b.classList.toggle('on', b.dataset.cdoc === key));
  try {
    $('#cDoc').innerHTML = md(await fileText(`carousels/${key}`), `carousels/${key.split('/')[0]}`);
  } catch (e) {
    toast(e.message);
  }
}

/* ── Navigation ───────────────────────────────────────────────────────── */
function showTab(name) {
  $$('#newTabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
  $$('form[data-form]').forEach((f) => f.classList.toggle('on', f.dataset.form === name));
}
function showLib(name) {
  $$('#libTabs button').forEach((b) => b.classList.toggle('on', b.dataset.lib === name));
  $$('[data-view]').forEach((v) => v.classList.toggle('on', v.dataset.view === name));
}
function pickIdea(id) {
  closeViewer();
  showTab('carousel');
  const f = $('[data-form=carousel]');
  f.idea.value = id;
  f.topic.value = '';
  f.scrollIntoView({ behavior: 'smooth', block: 'center' });
  $('.go', f).focus();
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-doc],[data-carousel],[data-build],[data-run],[data-cmd],[data-trend],[data-tool],[data-tab],[data-lib],[data-cdoc],[data-render],[data-revise]');
  if (!t || t.disabled) return;
  const d = t.dataset;
  if (d.doc) { e.preventDefault(); openDoc(d.doc); }
  else if (d.carousel) openCarousel(d.carousel);
  else if (d.build) pickIdea(d.build);
  else if (d.run) attach(d.run);
  else if (d.cmd) { const ta = $('[data-form=custom] textarea'); ta.value = `${d.cmd} `; ta.focus(); }
  else if (d.trend) showTrend(d.trend);
  else if (d.tool !== undefined) toggleTool(t);
  else if (d.tab) showTab(d.tab);
  else if (d.lib) showLib(d.lib);
  else if (d.cdoc) showCarouselDoc(d.cdoc);
  else if (d.render) start({ action: 'render', slug: d.render });
  else if (d.revise) {
    closeViewer();
    showTab('revise');
    const f = $('[data-form=revise]');
    f.slug.value = d.revise;
    f.feedback.focus();
  }
});

for (const f of $$('form[data-form]')) {
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(f));
    if (f.dataset.form === 'carousel') {
      if (data.topic.trim()) delete data.idea;
      else if (!data.idea) return toast('Pick an idea from the backlog or type a topic.');
    }
    start({ action: f.dataset.form, ...data });
  });
}
$('#reply').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = $('#reply input');
  if (!input.value.trim() || !current) return;
  start({ action: 'reply', parent: current, prompt: input.value });
  input.value = '';
});
$('#stop').addEventListener('click', () => current && api(`/api/runs/${current}/stop`, {}).catch((e) => toast(e.message)));
$('#refresh').addEventListener('click', load);
$('#vClose').addEventListener('click', closeViewer);
$('#viewer').addEventListener('click', (e) => e.target.id === 'viewer' && closeViewer());
document.addEventListener('keydown', (e) => e.key === 'Escape' && closeViewer());
document.addEventListener('visibilitychange', () => !document.hidden && (document.title = 'Lyceum Studio'));

load();
