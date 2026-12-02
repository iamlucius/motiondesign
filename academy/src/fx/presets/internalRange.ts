/**
 * internalRange — Internal liquidity. A dotted dealing range with fair value
 * gaps inside it, each a small grid of dots. The price line swings within the
 * range and taps into every gap; as it does, the gap's dots clear (the
 * imbalance is filled) and the outline dims to "mitigated".
 */
import { clamp, drawGlow, easeInOutSine, rng, type FxInstance } from '../engine';
import { Polyline, Pops, dotLine, dotRect, drawHead, strokeGlow } from './common';

interface Gap {
  x: number;
  y: number;
  w: number;
  h: number;
  s: number; // path length where price taps it
  fromAbove: boolean;
  hitAt: number; // time of the tap (or -1)
}

export function internalRange(): FxInstance {
  let w = 0;
  let h = 0;
  let box = { x: 0, y: 0, w: 0, h: 0 };
  let gaps: Gap[] = [];
  const line = new Polyline();
  const pops = new Pops();
  let t = 0;
  let seed = 3;
  const DRAW = 4.4;
  const HOLD = 1.3;
  const FADE = 1.0;
  const CYCLE = DRAW + HOLD + FADE;

  function generate() {
    const r = rng(seed++ * 7919);
    box = { x: w * 0.06, y: h * 0.14, w: w * 0.88, h: h * 0.72 };
    const n = 3;
    const step = box.w / (n + 1);
    gaps = [];
    const pts = [];
    let high = r() < 0.5;
    pts.push({ x: box.x + 2, y: high ? box.y + box.h * 0.12 : box.y + box.h * 0.88 });
    for (let i = 0; i < n; i++) {
      const gw = Math.max(12, box.w * 0.11);
      const gh = Math.max(8, box.h * (0.12 + r() * 0.06));
      const cx = box.x + step * (i + 1) + (r() - 0.5) * step * 0.25;
      const gy = box.y + box.h * (0.22 + r() * 0.42);
      // Swing to an extreme, then retrace into the gap.
      high = !high;
      const swingY = high ? box.y + box.h * (0.04 + r() * 0.1) : box.y + box.h * (0.86 + r() * 0.1);
      pts.push({ x: cx - step * 0.42, y: swingY });
      const fromAbove = swingY < gy;
      const tapY = gy + gh * (fromAbove ? 0.62 : 0.38);
      pts.push({ x: cx, y: tapY });
      gaps.push({ x: cx - gw / 2, y: gy, w: gw, h: gh, s: 0, fromAbove, hitAt: -1 });
    }
    high = !high;
    pts.push({ x: box.x + box.w - 2, y: high ? box.y + box.h * 0.06 : box.y + box.h * 0.94 });
    line.set(pts);
    gaps.forEach((g, i) => (g.s = line.lengthTo(2 + i * 2)));
  }

  return {
    settleTime: DRAW + 0.4,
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
        pops.clear();
        generate();
      }
      const s = easeInOutSine(clamp(t / DRAW)) * line.total;
      for (const g of gaps) {
        if (g.hitAt < 0 && s >= g.s) {
          g.hitAt = t;
          pops.burst(g.x + g.w / 2, g.fromAbove ? g.y : g.y + g.h, 6, { dir: g.fromAbove ? -Math.PI / 2 : Math.PI / 2, speed: 22, life: 0.9 });
        }
      }
      pops.update(dt);
    },
    draw(ctx) {
      if (!line.pts.length) return;
      const prog = clamp(t / DRAW);
      const s = easeInOutSine(prog) * line.total;
      const fade = t > DRAW + HOLD ? 1 - clamp((t - DRAW - HOLD) / FADE) : 1;

      // The dealing range and its equilibrium.
      dotRect(ctx, box.x, box.y, box.w, box.h, 5, 0.22);
      dotLine(ctx, box.x, box.y + box.h / 2, box.x + box.w, box.y + box.h / 2, 7, 0.09);

      // Gaps: a grid of dots that clears as the imbalance fills.
      for (const g of gaps) {
        const since = g.hitAt < 0 ? -1 : t - g.hitAt;
        const fill = since < 0 ? 0 : clamp(since / 0.7);
        const flash = since < 0 ? 0 : Math.max(0, 1 - since / 0.9);
        ctx.strokeStyle = `rgba(255,255,255,${(0.42 - fill * 0.26 + flash * 0.4).toFixed(3)})`;
        ctx.lineWidth = 0.75;
        ctx.strokeRect(g.x + 0.5, g.y + 0.5, g.w, g.h);
        ctx.fillStyle = 'rgba(255,255,255,0.32)';
        for (let yy = g.y + 2.5; yy < g.y + g.h - 1; yy += 3) {
          // Clear from the side price entered.
          const k = (yy - g.y) / g.h;
          const cleared = g.fromAbove ? k < fill * 1.15 : 1 - k < fill * 1.15;
          if (cleared) continue;
          for (let xx = g.x + 2.5; xx < g.x + g.w - 1; xx += 3) ctx.fillRect(xx, yy, 1, 1);
        }
        if (flash > 0) drawGlow(ctx, g.x + g.w / 2, g.y + g.h / 2, Math.max(g.w, g.h) * 0.9, 0.35 * flash);
      }

      // Price.
      const head = line.at(s);
      strokeGlow(ctx, line.path(s), fade);
      if (t < DRAW + HOLD) drawHead(ctx, head.x, head.y, fade, t);
      pops.draw(ctx, fade);
    },
  };
}
