/**
 * Short cut (no sound): home screen opens → cursor hovers the four cards → clicks
 * Trades → the equity curve draws up → hold → end.
 * Same deterministic 60fps method as capture.cjs (see vtime.js).
 * Usage: node capture-trades.cjs <profile-dir> <frames-dir>   (app served at http://localhost:4173)
 */
const { chromium } = require('playwright');
const fs = require('fs');
const [,, PROFILE, OUT] = process.argv;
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
  const cur = { x: 1180, y: 700, o: 0, press: 1 };
  let pressT = -1;
  let probe = { dots: 0, total: 0 };
  const events = [];
  const log = (type, extra = {}) => events.push({ t: +(f / FPS).toFixed(4), type, ...extra });
  const t0 = Date.now();

  async function frame() {
    if (pressT >= 0) {
      const k = (f - pressT) / 14;
      cur.press = k < 0.25 ? 1 - 0.3 * (k / 0.25) : k < 1 ? 0.7 + 0.3 * ((k - 0.25) / 0.75) : 1;
      if (k >= 1) pressT = -1;
    }
    probe = (await page.evaluate(([ms, c]) => window.__vt.step(ms, c), [DT, { ...cur }])) || probe;
    await page.screenshot({ path: `${OUT}/f${String(f).padStart(5, '0')}.png` });
    f++;
    if (f % 300 === 0) console.log(`  ${(f / FPS).toFixed(1)}s  (${((Date.now() - t0) / f).toFixed(0)} ms/frame)`);
  }
  const hold = async (sec) => { for (let i = 0; i < Math.round(sec * FPS); i++) await frame(); };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  async function moveTo(x, y, sec, opts = {}) {
    const n = Math.max(1, Math.round(sec * FPS));
    const sx = cur.x, sy = cur.y, so = cur.o;
    const bend = opts.bend ?? 0.12;
    const mx = (sx + x) / 2 - (y - sy) * bend, my = (sy + y) / 2 + (x - sx) * bend;
    for (let i = 1; i <= n; i++) {
      const k = ease(i / n), u = 1 - k;
      cur.x = u * u * sx + 2 * u * k * mx + k * k * x;
      cur.y = u * u * sy + 2 * u * k * my + k * k * y;
      if (opts.fadeIn) cur.o = Math.min(1, i / (n * 0.5));
      if (opts.fadeOut) cur.o = so * (1 - ease(i / n));
      await page.mouse.move(cur.x, cur.y);
      await frame();
    }
  }
  async function click(what) {
    await page.mouse.down();
    pressT = f;
    log('click', { what });
    await frame();
    await page.mouse.up();
  }
  async function center(sel, dx = 0.5, dy = 0.5) {
    const b = await page.locator(sel).first().boundingBox();
    return { x: b.x + b.width * dx, y: b.y + b.height * dy };
  }

  /* 1 ─ Home: dots assemble, "Trading Hub" fades in */
  for (let i = 0; i < 120; i++) {
    await frame();
    if (i > 6 && (await page.evaluate(() => document.querySelectorAll('canvas').length > 0))) break;
  }
  await hold(1.6);
  await moveTo(900, 600, 1.4, { fadeIn: true, bend: 0.06 });
  await moveTo(718, 432, 1.2, { bend: 0.12 });
  await hold(0.5);

  /* 2 ─ Open: the arms part */
  await click('home');
  await hold(0.7);
  await moveTo(720, 640, 1.1, { bend: 0.05 });
  await hold(1.3); // cards stagger in

  /* 3 ─ Hover the cards, right to left: Oath, Treasury, Setups, Trades */
  let c;
  if (await page.locator('button[aria-label="Open Oath"]').count()) {
    c = await center('button[aria-label="Open Oath"]', 0.5, 0.45);
    await moveTo(c.x, c.y, 1.0);
    await hold(0.8);
    c = await center('button[aria-label="Open Treasury"]', 0.5, 0.45);
    await moveTo(c.x, c.y, 0.8);
  } else {
    c = await center('button[aria-label="Open Treasury"]', 0.5, 0.45);
    await moveTo(c.x, c.y, 1.0);
  }
  await hold(0.8);
  c = await center('button[aria-label="Open Setups"]', 0.5, 0.45);
  await moveTo(c.x, c.y, 0.8);
  await hold(0.8);
  c = await center('button[aria-label="Open Trades"]', 0.5, 0.45);
  await moveTo(c.x, c.y, 0.8);
  await hold(0.9);

  /* 4 ─ Into Trades: the curve draws up */
  await click('trades');
  await hold(0.5);
  // Ease the cursor away and fade it so the chart is unobstructed.
  await moveTo(1300, 760, 1.6, { fadeOut: true, bend: 0.08 });
  // Wait for the last trade point (with a safety cap).
  for (let i = 0; i < 20 * FPS; i++) {
    if (probe.total > 0 && probe.dots >= probe.total) break;
    await frame();
  }
  log('replay-end');
  await hold(3.0); // labels settle on the finished curve; the encode fades out over the last 1.2s
  log('end');

  fs.writeFileSync(OUT + '/../events.json', JSON.stringify({ fps: FPS, frames: f, events }, null, 1));
  console.log('frames:', f, 'duration:', (f / FPS).toFixed(2) + 's');
  await ctx.close();
})();
