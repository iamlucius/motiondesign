/**
 * Deterministic 60fps capture of the hub for the promo video.
 * Every frame: advance the page's virtual clock by exactly 1/60 s, move the
 * cursor, screenshot. Events are logged with their exact time for the sound.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const [,, PROFILE, OUT] = process.argv;
// Usage: node capture.cjs <profile-dir> <frames-dir>   (app served at http://localhost:4173)
const FPS = 60;
const DT = 1000 / FPS;

(async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE, { viewport: { width: 1440, height: 810 }, deviceScaleFactor: 4 / 3, serviceWorkers: 'block' });
  await ctx.addInitScript({ path: __dirname + '/vtime.js' });
  const page = ctx.pages()[0] || (await ctx.newPage());
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto('http://localhost:4173/');
  await page.waitForFunction(() => !!window.__vt);
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  let f = 0;
  const cur = { x: 1240, y: 700, o: 0, press: 1 };
  let scroll = null;
  let pressT = -1;
  let lastDots = 0;
  const events = [];
  const log = (type, extra = {}) => events.push({ t: +(f / FPS).toFixed(4), type, ...extra });
  const t0 = Date.now();

  async function frame() {
    // cursor press animation
    if (pressT >= 0) {
      const k = (f - pressT) / 14;
      cur.press = k < 0.25 ? 1 - 0.3 * (k / 0.25) : k < 1 ? 0.7 + 0.3 * ((k - 0.25) / 0.75) : 1;
      if (k >= 1) pressT = -1;
    }
    const probe = await page.evaluate(([ms, c]) => window.__vt.step(ms, c), [DT, { ...cur, scroll }]);
    if (probe && probe.dots > lastDots) for (let i = lastDots; i < probe.dots; i++) log('trade', { pos: probe.pos, level: probe.level, i });
    if (probe) lastDots = probe.dots;
    await page.screenshot({ path: `${OUT}/f${String(f).padStart(5, '0')}.png` });
    f++;
    if (f % 300 === 0) console.log(`  ${(f / FPS).toFixed(1)}s  (${((Date.now() - t0) / f).toFixed(0)} ms/frame)`);
  }
  const hold = async (sec) => { for (let i = 0; i < Math.round(sec * FPS); i++) await frame(); };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  async function moveTo(x, y, sec, opts = {}) {
    const n = Math.max(1, Math.round(sec * FPS));
    const sx = cur.x, sy = cur.y;
    // gentle arc for a hand-drawn feel
    const bend = opts.bend ?? 0.12;
    const mx = (sx + x) / 2 - (y - sy) * bend, my = (sy + y) / 2 + (x - sx) * bend;
    for (let i = 1; i <= n; i++) {
      const k = ease(i / n), u = 1 - k;
      cur.x = u * u * sx + 2 * u * k * mx + k * k * x;
      cur.y = u * u * sy + 2 * u * k * my + k * k * y;
      if (opts.fadeIn) cur.o = Math.min(1, i / (n * 0.4));
      if (opts.fadeOut) cur.o = 1 - i / n;
      await page.mouse.move(cur.x, cur.y);
      await frame();
    }
  }
  async function click(type) {
    await page.mouse.down();
    pressT = f;
    log('click', { what: type });
    await frame();
    await page.mouse.up();
  }
  async function center(sel, dx = 0.5, dy = 0.5) {
    const b = await page.locator(sel).first().boundingBox();
    return { x: b.x + b.width * dx, y: b.y + b.height * dy };
  }
  async function scrollTween(sel, from, to, sec) {
    const n = Math.round(sec * FPS);
    for (let i = 1; i <= n; i++) {
      scroll = { sel, top: from + (to - from) * ease(i / n) };
      await frame();
    }
    scroll = null;
  }

  /* ───────────── 1. Home ───────────── */
  log('start');
  // wait until the dots start assembling
  for (let i = 0; i < 120; i++) {
    await frame();
    const has = await page.evaluate(() => document.querySelectorAll('canvas').length > 0);
    if (has && i > 6) break;
  }
  log('home-assemble');
  await hold(1.4);
  log('cursor-in');
  await moveTo(1020, 560, 1.4, { fadeIn: true, bend: 0.05 });
  await moveTo(430, 470, 2.0, { bend: -0.08 }); // sweep across the arm — dots push away
  await hold(0.2);
  await moveTo(718, 432, 1.1, { bend: 0.1 });
  await hold(0.35);
  await click('home');
  log('doors-open');
  await hold(0.6);
  await moveTo(720, 600, 1.0, { bend: 0.06 });
  await hold(1.4); // cards stagger in

  /* ───────────── 2. Hub hover ───────────── */
  let c = await center('button[aria-label="Open Treasury"]', 0.5, 0.45);
  await moveTo(c.x, c.y, 0.9);
  log('hover');
  await hold(0.6);
  c = await center('button[aria-label="Open Setups"]', 0.5, 0.45);
  await moveTo(c.x, c.y, 0.7);
  log('hover');
  await hold(0.5);
  c = await center('button[aria-label="Open Trades"]', 0.5, 0.45);
  await moveTo(c.x, c.y, 0.7);
  log('hover');
  await hold(0.5);

  /* ───────────── 3. Trades replay ───────────── */
  await click('card');
  log('expand');
  await hold(0.8);
  await moveTo(1180, 640, 1.6, { bend: 0.1 });
  // replay runs ~9s from ~0.42s after open
  await hold(5.0);
  await moveTo(1040, 330, 2.2, { bend: -0.06 });
  await hold(2.0);
  log('replay-end');

  /* ───────────── 4. Calendar ───────────── */
  c = await center('button[role=tab]:has-text("Calendar")');
  await moveTo(c.x, c.y, 0.9);
  await click('tab');
  log('to-calendar');
  await hold(1.5);
  // The calendar opens on the current month; step back to the months with trades.
  c = await center('button[aria-label="Previous month"]');
  await moveTo(c.x, c.y, 0.8);
  await click('nav');
  log('month', { dir: -1 });
  await hold(1.2);
  await click('nav');
  log('month', { dir: -1 });
  await hold(1.1);
  c = await center('button[aria-label="Next month"]');
  await moveTo(c.x, c.y, 0.4);
  await click('nav');
  log('month', { dir: 1 });
  await hold(0.9);
  const best = await page.evaluate(() => {
    let best = null, bestR = -1e9;
    for (const b of document.querySelectorAll('button[aria-label^="20"]')) {
      const m = /: ([+−-][\d.]+)R/.exec(b.getAttribute('aria-label') || '');
      if (!m || b.disabled) continue;
      const r = parseFloat(m[1].replace('−', '-'));
      if (r > bestR) { bestR = r; best = b.getAttribute('aria-label'); }
    }
    return best;
  });
  if (best) {
    c = await center(`button[aria-label="${best}"]`);
    await moveTo(c.x, c.y, 1.0);
    log('hover');
    await hold(0.35);
    await click('day');
    log('day');
    await hold(0.5);
    const scroller = 'div[role="dialog"][aria-label="Trades"] > div';
    const top = await page.evaluate((s) => { const el = document.querySelector(s); return el ? el.scrollHeight - el.clientHeight : 0; }, scroller);
    const target = Math.min(top, 420);
    await scrollTween(scroller, 0, target, 1.4);
    await hold(1.6);
    await scrollTween(scroller, target, 0, 1.1);
  }
  await hold(0.3);

  /* ───────────── 5. Back → Setups ───────────── */
  c = await center('button:has-text("← Hub")');
  await moveTo(c.x, c.y, 1.0);
  await click('back');
  log('collapse');
  await hold(1.0);
  c = await center('button[aria-label="Open Setups"]', 0.5, 0.45);
  await moveTo(c.x, c.y, 0.9);
  await click('card');
  log('expand');
  log('schematic', { delay: 0.32 + 0.9 });
  await hold(2.6);
  const sScroller = 'div[role="dialog"][aria-label="Setups"] > div';
  await scrollTween(sScroller, 0, 560, 2.0);
  await hold(0.4);
  const tick = await page.locator('button[aria-label="Tick"]').first().boundingBox().catch(() => null);
  if (tick) {
    await moveTo(tick.x + tick.width / 2, tick.y + tick.height / 2, 1.0);
    await hold(0.2);
    await click('tick');
    log('tick');
    await hold(0.9);
  }
  await scrollTween(sScroller, 560, 0, 1.2);
  c = await center('button:has-text("← Hub")');
  await moveTo(c.x, c.y, 0.9);
  await click('back');
  log('collapse');
  await hold(1.0);

  /* ───────────── 6. Treasury ───────────── */
  c = await center('button[aria-label="Open Treasury"]', 0.5, 0.45);
  await moveTo(c.x, c.y, 1.0);
  await click('card');
  log('expand');
  log('treasury', { delay: 0.32 + 0.4 });
  await hold(1.0);
  await moveTo(1180, 470, 1.4, { bend: 0.08 });
  await hold(1.6);
  c = await center('button:has-text("← Hub")');
  await moveTo(c.x, c.y, 1.1);
  await click('back');
  log('collapse');
  await hold(1.2);

  /* ───────────── 7. Outro ───────────── */
  c = await center('button[aria-label="Back to the home screen"]');
  await moveTo(c.x, c.y, 1.2);
  await hold(0.2);
  await click('home-back');
  log('doors-close');
  await moveTo(720, 760, 1.3, { fadeOut: true, bend: 0.05 });
  log('title');
  await hold(3.6);
  log('end');

  fs.writeFileSync(OUT + '/../events.json', JSON.stringify({ fps: FPS, frames: f, events }, null, 1));
  console.log('frames:', f, 'duration:', (f / FPS).toFixed(2) + 's', 'events:', events.length);
  await ctx.close();
})();
