/**
 * externalSweep — External liquidity. Equal highs above the range and equal
 * lows below it, each with a pool of resting orders (a thin band of dots).
 * Price builds the range, then runs through one side: the pool bursts as the
 * stops are taken, and price snaps back inside. Alternates sides each cycle.
 */
import { clamp, drawGlow, easeInOutSine, rng, type FxInstance } from '../engine';
import { Polyline, Pops, dotLine, drawHead, strokeGlow } from './common';

const POOL = 46;

export function externalSweep(): FxInstance {
  let w = 0;
  let h = 0;
  let topY = 0;
  let botY = 0;
  const line = new Polyline();
  const pops = new Pops();
  // Pools: [0] buy-side (above), [1] sell-side (below)
  const px = [new Float32Array(POOL), new Float32Array(POOL)];
  const py = [new Float32Array(POOL), new Float32Array(POOL)];
  const pvx = [new Float32Array(POOL), new Float32Array(POOL)];
  const pvy = [new Float32Array(POOL), new Float32Array(POOL)];
  const pal = [new Float32Array(POOL), new Float32Array(POOL)];
  const phase = new Float32Array(POOL);
  const taken = [-1, -1];
  let ticks: number[] = [];
  let side = 0; // which side gets swept this cycle
  let sweepS = 0;
  let t = 0;
  let seed = 11;
  const DRAW = 4.2;
  const HOLD = 1.3;
  const FADE = 1.0;
  const CYCLE = DRAW + HOLD + FADE;

  for (let i = 0; i < POOL; i++) phase[i] = Math.random() * Math.PI * 2;

  function seedPools() {
    for (let s = 0; s < 2; s++) {
      const y0 = s === 0 ? topY : botY;
      for (let i = 0; i < POOL; i++) {
        px[s][i] = w * 0.12 + Math.random() * w * 0.76;
        py[s][i] = y0 + (s === 0 ? -1 : 1) * (2 + Math.random() * 7);
        pvx[s][i] = 0;
        pvy[s][i] = 0;
        pal[s][i] = 0.25 + Math.random() * 0.5;
      }
      taken[s] = -1;
    }
  }

  function generate() {
    const r = rng(seed++ * 4241);
    topY = h * 0.24;
    botY = h * 0.76;
    const mid = h / 2;
    const pts = [{ x: w * 0.06, y: mid + (r() - 0.5) * h * 0.1 }];
    // Equal highs and equal lows: swings that stop just short of each line.
    ticks = [];
    const swings = 4;
    let up = r() < 0.5;
    for (let i = 0; i < swings; i++) {
      const x = w * (0.16 + i * 0.15) + (r() - 0.5) * w * 0.03;
      const y = up ? topY + 3 + r() * 2 : botY - 3 - r() * 2;
      pts.push({ x, y });
      ticks.push(x, up ? 0 : 1);
      up = !up;
    }
    // The run: through the chosen side, then back inside.
    const sx = w * 0.8;
    const sweepY = side === 0 ? topY - h * 0.13 : botY + h * 0.13;
    const pre = pts[pts.length - 1];
    if ((side === 0 && pre.y < mid) || (side === 1 && pre.y > mid)) pts.push({ x: (pre.x + sx) / 2, y: side === 0 ? mid + h * 0.12 : mid - h * 0.12 });
    pts.push({ x: sx, y: sweepY });
    pts.push({ x: w * 0.94, y: side === 0 ? mid + h * 0.05 : mid - h * 0.05 });
    line.set(pts);
    // Where the run crosses the liquidity line.
    const si = pts.length - 2;
    const P = pts[si - 1];
    const S = pts[si];
    const ly = side === 0 ? topY : botY;
    const k = clamp((ly - P.y) / (S.y - P.y || 1));
    sweepS = line.lengthTo(si - 1) + k * (line.lengthTo(si) - line.lengthTo(si - 1));
    seedPools();
  }

  return {
    settleTime: DRAW + 0.5,
    fps: 60,
    resize(nw, nh) {
      w = nw;
      h = nh;
      t = 0;
      pops.clear();
      generate();
    },
    update(dt) {
      t += dt;
      if (t >= CYCLE) {
        t -= CYCLE;
        side = 1 - side;
        pops.clear();
        generate();
      }
      const s = easeInOutSine(clamp(t / DRAW)) * line.total;
      if (taken[side] < 0 && s >= sweepS) {
        taken[side] = t;
        const dir = side === 0 ? -1 : 1;
        for (let i = 0; i < POOL; i++) {
          pvx[side][i] = (Math.random() - 0.5) * 50;
          pvy[side][i] = dir * (18 + Math.random() * 46);
        }
        const hp = line.at(s);
        pops.burst(hp.x, side === 0 ? topY : botY, 10, { dir: dir * (Math.PI / 2), speed: 34, life: 1 });
      }
      for (let k = 0; k < 2; k++) {
        if (taken[k] < 0) continue;
        for (let i = 0; i < POOL; i++) {
          pvx[k][i] *= 1 - dt * 1.3;
          pvy[k][i] *= 1 - dt * 1.3;
          px[k][i] += pvx[k][i] * dt;
          py[k][i] += pvy[k][i] * dt;
        }
      }
      pops.update(dt);
    },
    draw(ctx) {
      if (!line.pts.length) return;
      const prog = clamp(t / DRAW);
      const s = easeInOutSine(prog) * line.total;
      const fade = t > DRAW + HOLD ? 1 - clamp((t - DRAW - HOLD) / FADE) : 1;
      const appear = clamp(t / 0.6);

      // Liquidity lines.
      for (let k = 0; k < 2; k++) {
        const y = k === 0 ? topY : botY;
        const gone = taken[k] < 0 ? 0 : clamp((t - taken[k]) / 0.5);
        dotLine(ctx, w * 0.06, y, w * 0.94, y, 4, (0.32 - gone * 0.2) * appear);
      }
      // Equal-high / equal-low marks.
      ctx.fillStyle = `rgba(255,255,255,${(0.55 * appear).toFixed(3)})`;
      for (let i = 0; i < ticks.length; i += 2) {
        const y = ticks[i + 1] === 0 ? topY : botY;
        ctx.fillRect(ticks[i] - 5, y - 0.5, 10, 1);
      }
      // Pools of resting orders.
      for (let k = 0; k < 2; k++) {
        const since = taken[k] < 0 ? -1 : t - taken[k];
        const a = since < 0 ? 1 : Math.max(0, 1 - since / 1.1);
        if (a <= 0) continue;
        for (let i = 0; i < POOL; i++) {
          const tw = 0.75 + Math.sin(t * 2.2 + phase[i]) * 0.25;
          const al = pal[k][i] * tw * a * appear * fade;
          if (al < 0.03) continue;
          ctx.fillStyle = `rgba(255,255,255,${al.toFixed(3)})`;
          ctx.fillRect(px[k][i] - 0.6, py[k][i] - 0.6, 1.2, 1.2);
        }
        if (since >= 0 && since < 0.8) drawGlow(ctx, line.at(sweepS).x, k === 0 ? topY : botY, 30, 0.4 * (1 - since / 0.8));
      }

      const head = line.at(s);
      strokeGlow(ctx, line.path(s), fade);
      if (t < DRAW + HOLD) drawHead(ctx, head.x, head.y, fade, t);
      pops.draw(ctx, fade);
    },
  };
}
