#!/usr/bin/env node
/**
 * Render a Lyceum carousel to 1600×2000 PNGs and check every slide.
 *
 *   node content/brand/kit/render.mjs content/carousels/<slug>/render/slides.html
 *   node content/brand/kit/render.mjs <slides.html> --serve     # live preview in a browser
 *
 * Before rendering it:
 *   • inlines <lyceum-include src="chart.svg"></lyceum-include>
 *   • fills {{data_key}} from the findings JSON named in <meta name="lyceum:data" content="…">
 *     (unknown keys are an ERROR: numbers can't be typed by hand)
 *   • fills {{BRAND_KEY}} from content/brand/PLACEHOLDERS.md (TODO values stay visible → warning)
 * Writes render/png/slide-NN.png, render/contact-sheet.png, render/qa.json.
 * Exit code 1 if QA finds errors (overflow, clipping, text outside the safe area, art over .keep-clear…).
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// require() also finds a globally installed Playwright (NODE_PATH); a bare ESM import would not.
// Locally: npm i -D playwright && npx playwright install chromium
const { chromium } = createRequire(import.meta.url)('playwright');

const KIT = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(KIT, '../../..');
const args = process.argv.slice(2);
const serveOnly = args.includes('--serve');
const htmlArg = args.find((a) => !a.startsWith('--'));
if (!htmlArg) {
  console.error('usage: node content/brand/kit/render.mjs <slides.html> [--serve]');
  process.exit(2);
}
const htmlPath = path.resolve(htmlArg);
const renderDir = path.dirname(htmlPath);

/* ── Build: includes, data, brand placeholders ───────────────────────── */
function brandValues() {
  const md = fs.readFileSync(path.join(ROOT, 'content/brand/PLACEHOLDERS.md'), 'utf8');
  const out = {};
  for (const m of md.matchAll(/^\|\s*`\{\{([A-Z0-9_]+)\}\}`\s*\|\s*([^|]*?)\s*\|/gm)) out[m[1]] = m[2];
  return out;
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function build() {
  let html = fs.readFileSync(htmlPath, 'utf8');
  html = html.replace(/<lyceum-include\s+src="([^"]+)"\s*>\s*<\/lyceum-include>/g, (_, src) =>
    fs.readFileSync(path.resolve(renderDir, src), 'utf8').replace(/<\?xml[^>]*>\s*/, ''),
  );
  const data = {};
  const dataFiles = [];
  for (const m of html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<meta\s+name="lyceum:data"\s+content="([^"]+)"/g)) {
    const file = path.resolve(renderDir, m[1]);
    Object.assign(data, JSON.parse(fs.readFileSync(file, 'utf8')).numbers || {});
    dataFiles.push(path.relative(ROOT, file));
  }
  const brand = brandValues();
  const unknown = new Set();
  const todo = new Set();
  html = html.replace(/<!--[\s\S]*?-->|\{\{\s*([A-Za-z0-9_.-]+)\s*\}\}/g, (whole, key) => {
    if (!key) return whole; // HTML comment: leave untouched
    if (/^[A-Z0-9_]+$/.test(key)) {
      const v = brand[key];
      if (v && !/^TODO/i.test(v)) return esc(v);
      todo.add(key);
      return whole;
    }
    // Typographic minus for negative numbers ("-26.9%" → "−26.9%").
    if (key in data) return esc(String(data[key]).replace(/(^|[\s(])-(?=[\d$])/g, '$1−'));
    unknown.add(key);
    return whole;
  });
  return { html, dataFiles, unknown: [...unknown], todo: [...todo] };
}

/* ── Tiny static server rooted at the repo (so fonts, art and modules load) ── */
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' };
const pageUrlPath = '/' + path.relative(ROOT, htmlPath).split(path.sep).join('/');
function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p === pageUrlPath) {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
        return res.end(build().html);
      }
      const file = path.join(ROOT, p);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404);
        return res.end('not found');
      }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

/* ── QA, run inside the page ─────────────────────────────────────────── */
function qaInPage() {
  const W = 1600, H = 2000;
  const SAFE = { l: 128, r: 1472, t: 176, b: 1824 }; // text must stay inside the hairline frame (+16px)
  const issues = [];
  const slides = Array.from(document.querySelectorAll('section.slide'));
  const fontErrors = Array.from(document.fonts).filter((f) => f.status === 'error').map((f) => `${f.family} ${f.weight} ${f.style}`);
  const loaded = Array.from(document.fonts).filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight} ${f.style}`);
  if (fontErrors.length) issues.push({ slide: 0, level: 'error', type: 'font', msg: 'fonts failed to load: ' + fontErrors.join(', ') });
  // Shrink a text rect from the font's full ascent/descent to the glyphs' actual ink (big numerals have tall line boxes).
  const g = document.createElement('canvas').getContext('2d');
  const ink = (r, cs, text) => {
    g.font = cs.font || `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const m = g.measureText(text.trim() || 'x');
    if (!m.fontBoundingBoxAscent) return r;
    const base = r.top + m.fontBoundingBoxAscent * (r.height / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent));
    return { ...r, top: base - m.actualBoundingBoxAscent, bottom: base + m.actualBoundingBoxDescent };
  };
  const inter = (a, b, pad = 0) => a.left < b.right - pad && a.right > b.left + pad && a.top < b.bottom - pad && a.bottom > b.top + pad;
  const snip = (t) => t.trim().replace(/\s+/g, ' ').slice(0, 60);

  slides.forEach((s, si) => {
    const n = si + 1;
    const sr = s.getBoundingClientRect();
    const rel = (r) => ({ left: r.left - sr.left, right: r.right - sr.left, top: r.top - sr.top, bottom: r.bottom - sr.top, width: r.width, height: r.height });
    const boxes = [];
    const walker = document.createTreeWalker(s, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim()) continue;
      const el = node.parentElement;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0.5 && r.height > 0.5).map(rel).map((r) => ink(r, cs, node.textContent));
      if (!rects.length) continue;
      const chrome = !!el.closest('.chrome-top, .chrome-bottom');
      boxes.push({ el, node, rects, chrome, text: node.textContent });
      const size = parseFloat(cs.fontSize);
      const inSvg = !!el.closest('svg');
      if (!inSvg && size < (chrome ? 24 : 26)) issues.push({ slide: n, level: 'warn', type: 'small-text', msg: `${size}px text: "${snip(node.textContent)}"` });
      for (const r of rects) {
        if (r.left < -0.5 || r.right > W + 0.5 || r.top < -0.5 || r.bottom > H + 0.5) {
          issues.push({ slide: n, level: 'error', type: 'off-slide', msg: `text outside the slide: "${snip(node.textContent)}"` });
          break;
        }
        if (!chrome && (r.left < SAFE.l || r.right > SAFE.r || r.top < SAFE.t || r.bottom > SAFE.b)) {
          issues.push({ slide: n, level: 'error', type: 'outside-safe-area', msg: `text crosses the frame (${Math.round(r.left)},${Math.round(r.top)})–(${Math.round(r.right)},${Math.round(r.bottom)}): "${snip(node.textContent)}"` });
          break;
        }
        if (chrome) {
          const band = el.closest('.chrome-top') ? [0, 160] : [1840, 2000];
          if (r.top < band[0] - 0.5 || r.bottom > band[1] + 0.5) {
            issues.push({ slide: n, level: 'error', type: 'chrome-overflow', msg: `header/footer text spills out of its band: "${snip(node.textContent)}"` });
            break;
          }
        }
      }
      // Clipped by an ancestor with overflow other than visible (inside the slide)?
      for (let a = el; a && a !== s; a = a.parentElement) {
        const ov = getComputedStyle(a);
        if (ov.overflowX !== 'visible' || ov.overflowY !== 'visible') {
          const ar = rel(a.getBoundingClientRect());
          if (rects.some((r) => r.left < ar.left - 1 || r.right > ar.right + 1 || r.top < ar.top - 1 || r.bottom > ar.bottom + 1)) {
            issues.push({ slide: n, level: 'error', type: 'clipped', msg: `text clipped by <${a.tagName.toLowerCase()} class="${a.className}">: "${snip(node.textContent)}"` });
          }
          break;
        }
      }
    }
    // Text overlapping other text (different elements, not nested)
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const A = boxes[i], B = boxes[j];
        if (A.el === B.el || A.el.contains(B.el) || B.el.contains(A.el)) continue;
        if (A.rects.some((ra) => B.rects.some((rb) => inter(ra, rb, 2)))) {
          issues.push({ slide: n, level: 'error', type: 'text-overlap', msg: `"${snip(A.text)}" overlaps "${snip(B.text)}"` });
        }
      }
    }
    // Art must never sit over key elements; over other text it's a warning.
    const arts = Array.from(s.querySelectorAll('.art')).map((a) => ({ a, r: rel(a.getBoundingClientRect()) }));
    const keys = Array.from(s.querySelectorAll('.keep-clear, .stat, .h1, .h2')).map((k) => ({ k, r: rel(k.getBoundingClientRect()) }));
    for (const { a, r } of arts) {
      for (const { k, r: kr } of keys) if (inter(r, kr)) issues.push({ slide: n, level: 'error', type: 'art-over-key', msg: `art "${a.getAttribute('src')}" overlaps key element "${snip(k.textContent)}"` });
      for (const b of boxes) if (!b.chrome && !keys.some(({ k }) => k.contains(b.el)) && b.rects.some((tr) => inter(r, tr))) {
        issues.push({ slide: n, level: a.classList.contains('dim') ? 'info' : 'warn', type: 'art-over-text', msg: `art "${a.getAttribute('src')}" sits behind "${snip(b.text)}"` });
      }
      if (!a.complete || !a.naturalWidth) issues.push({ slide: n, level: 'error', type: 'missing-art', msg: `image failed to load: ${a.getAttribute('src')}` });
    }
    // Template text that was never replaced (.todo, from carousel-template.html)
    for (const t of s.querySelectorAll('.todo')) issues.push({ slide: n, level: 'error', type: 'template-text', msg: `template text not replaced: "${snip(t.textContent)}"` });
    // Brand placeholders still showing
    const left =(s.innerText.match(/\{\{[A-Z0-9_]+\}\}/g) || []);
    for (const k of new Set(left)) issues.push({ slide: n, level: 'warn', type: 'todo-placeholder', msg: `${k} not filled in yet (content/brand/PLACEHOLDERS.md)` });
  });
  return { slides: slides.length, fontsLoaded: loaded, issues };
}

/* ── Main ────────────────────────────────────────────────────────────── */
const built = build();
if (built.unknown.length) {
  console.error(`✗ Unknown data keys (not in ${built.dataFiles.join(', ') || 'any lyceum:data JSON'}): ${built.unknown.join(', ')}`);
  console.error('  Every number must come from a stats script. Add it to the script → findings JSON, then re-render.');
  process.exit(1);
}
const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
if (serveOnly) {
  console.log(`Preview: ${base}${pageUrlPath}  (Ctrl+C to stop)`);
} else {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 2000 }, deviceScaleFactor: 1 });
  const consoleErrors = [];
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
  page.on('pageerror', (e) => consoleErrors.push(String(e)));
  await page.goto(base + pageUrlPath, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.documentElement.dataset.lyceumReady === '1', null, { timeout: 15000 });
  const qa = await page.evaluate(qaInPage);
  for (const e of consoleErrors) qa.issues.push({ slide: 0, level: 'error', type: 'console', msg: e });

  const pngDir = path.join(renderDir, 'png');
  fs.mkdirSync(pngDir, { recursive: true });
  for (const f of fs.readdirSync(pngDir)) if (/^slide-\d+\.png$/.test(f)) fs.unlinkSync(path.join(pngDir, f));
  const files = [];
  for (let i = 0; i < qa.slides; i++) {
    const file = path.join(pngDir, `slide-${String(i + 1).padStart(2, '0')}.png`);
    await page.locator('section.slide').nth(i).screenshot({ path: file });
    files.push(file);
  }

  // Contact sheet at 25% (≈ phone size): if a key number is unreadable here, it's too small.
  const cols = Math.min(5, files.length);
  const tiles = files.map((f, i) => `<figure><img src="/${path.relative(ROOT, f).split(path.sep).join('/')}"><figcaption>${String(i + 1).padStart(2, '0')}</figcaption></figure>`).join('');
  const sheet = await browser.newPage({ viewport: { width: cols * 400 + (cols + 1) * 24, height: 800 }, deviceScaleFactor: 1 });
  await sheet.goto(base + '/content/brand/kit/lyceum.css'); // same origin for the images
  await sheet.setContent(`<html><body style="margin:0;background:#050505;padding:24px;display:grid;grid-template-columns:repeat(${cols},400px);gap:24px;font:400 14px 'JetBrains Mono',monospace;color:#8c8c8c">
    <style>figure{margin:0}img{width:400px;height:500px;display:block}figcaption{padding-top:8px;letter-spacing:.2em}</style>${tiles}</body></html>`, { waitUntil: 'networkidle' });
  await sheet.screenshot({ path: path.join(renderDir, 'contact-sheet.png'), fullPage: true });
  await browser.close();

  const errors = qa.issues.filter((i) => i.level === 'error');
  const warns = qa.issues.filter((i) => i.level === 'warn');
  const report = {
    file: path.relative(ROOT, htmlPath),
    rendered_at: new Date().toISOString(),
    data_files: built.dataFiles,
    brand_todo: built.todo,
    slides: qa.slides,
    fonts_loaded: qa.fontsLoaded,
    summary: { errors: errors.length, warnings: warns.length },
    issues: qa.issues,
  };
  fs.writeFileSync(path.join(renderDir, 'qa.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(`Rendered ${qa.slides} slides → ${path.relative(ROOT, pngDir)}/  (+ contact-sheet.png, qa.json)`);
  for (const i of qa.issues.filter((x) => x.level !== 'info')) console.log(`  ${i.level === 'error' ? '✗' : '!'} slide ${String(i.slide).padStart(2, '0')} ${i.type}: ${i.msg}`);
  console.log(`QA: ${errors.length} error(s), ${warns.length} warning(s)${built.todo.length ? ` · placeholders to fill: ${built.todo.join(', ')}` : ''}`);
  server.close();
  process.exit(errors.length ? 1 : 0);
}
