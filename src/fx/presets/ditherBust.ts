/**
 * ditherBust — a slowly rotating classical bust, ray-marched from an SDF and
 * drawn as ordered-dithered white dots. Frames are cached per angle step, so
 * after one revolution it costs almost nothing.
 */
import { drawDots, drawGlow, type FxInstance } from '../engine';
import { renderBust } from '../bust';
import { bayer } from '../dither';

export function ditherBust(opts: { cell?: number; period?: number; src?: string } = {}): FxInstance {
  let cell = opts.cell ?? 3;
  const period = opts.period ?? 28; // seconds per revolution
  const STEPS = 180;
  let w = 0;
  let h = 0;
  let cols = 0;
  let rows = 0;
  let angle = -0.6;
  let t = 0;
  const cache = new Map<number, { n: number; xs: Float32Array; ys: Float32Array; as: Float32Array; rs: Float32Array }>();
  let lum = new Float32Array(0);
  let alpha = new Float32Array(0);
  let fl = new Float32Array(0);

  function frame(idx: number) {
    let f = cache.get(idx);
    if (f) return f;
    const a = (idx / STEPS) * Math.PI * 2;
    renderBust(cols, rows, a, { lum, alpha }, { light: [-0.5, 0.5, 0.7] });
    const max = cols * rows;
    const xs = new Float32Array(max);
    const ys = new Float32Array(max);
    const as = new Float32Array(max);
    const rs = new Float32Array(max);
    let n = 0;
    const offX = (w - cols * cell) / 2 + cell / 2;
    const offY = (h - rows * cell) / 2 + cell / 2;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        if (!alpha[i]) continue;
        const v = Math.min(1, lum[i] * 1.08);
        if (v <= bayer(x, y)) continue;
        xs[n] = offX + x * cell;
        ys[n] = offY + y * cell;
        as[n] = 0.3 + 0.7 * v;
        rs[n] = Math.max(0.5, cell * (0.18 + 0.12 * v));
        n++;
      }
    }
    f = { n, xs: xs.slice(0, n), ys: ys.slice(0, n), as: as.slice(0, n), rs: rs.slice(0, n) };
    cache.set(idx, f);
    return f;
  }

  let drawA = new Float32Array(0);

  return {
    settleTime: 0,
    fps: 30,
    resize(nw, nh) {
      w = nw;
      h = nh;
      // Small surfaces (e.g. the top-corner icon) need finer cells to stay legible.
      if (!opts.cell) cell = Math.min(w, h) < 90 ? 1.5 : Math.min(w, h) < 160 ? 2.5 : 3;
      cols = Math.max(4, Math.floor(w / cell));
      rows = Math.max(4, Math.floor(h / cell));
      lum = new Float32Array(cols * rows);
      alpha = new Float32Array(cols * rows);
      fl = new Float32Array(cols * rows).fill(1);
      drawA = new Float32Array(cols * rows);
      cache.clear();
    },
    update(dt) {
      t += dt;
      angle += (dt / period) * Math.PI * 2;
      // flicker ~2%
      const n = fl.length;
      const count = Math.max(1, Math.round(n * 0.006));
      for (let k = 0; k < count; k++) fl[(Math.random() * n) | 0] = 0.15 + Math.random() * 0.5;
      const rec = Math.min(1, dt * 6);
      for (let i = 0; i < n; i++) if (fl[i] < 1) fl[i] = Math.min(1, fl[i] + (1 - fl[i]) * rec + 0.002);
    },
    draw(ctx) {
      if (!cols) return;
      const a = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const idx = Math.round((a / (Math.PI * 2)) * STEPS) % STEPS;
      const f = frame(idx);
      const n = Math.min(f.n, drawA.length);
      for (let i = 0; i < n; i++) drawA[i] = f.as[i] * fl[i % fl.length];
      drawGlow(ctx, w * 0.42, h * 0.38, Math.min(w, h) * 0.45, 0.05);
      drawDots(ctx, n, f.xs, f.ys, drawA, f.rs);
    },
  };
}
