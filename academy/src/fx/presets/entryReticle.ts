/**
 * entryReticle — Entry points. Price sweeps a high, displaces through
 * structure and leaves a fair value gap. As it retraces, a reticle glides in
 * and tightens onto the gap; on the touch it locks with a ping, the order
 * line extends, and price runs to the target. Alternates sells and buys.
 */
import { clamp, drawGlow, easeInOutCubic, easeInOutSine, lerp, type FxInstance } from '../engine';
import { Polyline, Pops, dotLine, drawHead, drawPing, strokeGlow, type Pt } from './common';

export function entryReticle(): FxInstance {
  let w = 0;
  let h = 0;
  const line = new Polyline();
  const pops = new Pops();
  let gap = { x: 0, y: 0, w: 0, h: 0 };
  let entry: Pt = { x: 0, y: 0 };
  let gapS = 0;
  let retraceS = 0;
  let entryS = 0;
  let lockedAt = -1;
  let buy = false;
  let t = 0;
  const DRAW = 4.6;
  const HOLD = 1.2;
  const FADE = 1.0;
  const CYCLE = DRAW + HOLD + FADE;

  function generate() {
    const Y = (v: number) => (buy ? h * (1 - v) : h * v);
    const X = (v: number) => w * v;
    const pts: Pt[] = [
      { x: X(0.05), y: Y(0.56) },
      { x: X(0.17), y: Y(0.34) },
      { x: X(0.26), y: Y(0.46) },
      { x: X(0.36), y: Y(0.14) }, // the sweep
      { x: X(0.5), y: Y(0.62) }, // displacement through structure
      { x: X(0.58), y: Y(0.54) },
      { x: X(0.66), y: Y(0.36) }, // retrace into the gap: entry
      { x: X(0.94), y: Y(0.88) }, // run to target
    ];
    line.set(pts);
    const gy0 = Y(0.29);
    const gy1 = Y(0.42);
    gap = { x: X(0.42), y: Math.min(gy0, gy1), w: X(0.3), h: Math.abs(gy1 - gy0) };
    entry = pts[6];
    gapS = line.lengthTo(4);
    retraceS = line.lengthTo(5);
    entryS = line.lengthTo(6);
    lockedAt = -1;
  }

  function reticle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
    if (a <= 0.01) return;
    // Faint crosshair across the canvas.
    dotLine(ctx, 0, y, w, y, 5, 0.12 * a);
    dotLine(ctx, x, 0, x, h, 5, 0.12 * a);
    ctx.strokeStyle = `rgba(255,255,255,${(0.85 * a).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2;
      ctx.moveTo(x + Math.cos(ang) * (r + 2), y + Math.sin(ang) * (r + 2));
      ctx.lineTo(x + Math.cos(ang) * (r + 6), y + Math.sin(ang) * (r + 6));
    }
    ctx.stroke();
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
        buy = !buy;
        pops.clear();
        generate();
      }
      const s = easeInOutSine(clamp(t / DRAW)) * line.total;
      if (lockedAt < 0 && s >= entryS) {
        lockedAt = t;
        pops.burst(entry.x, entry.y, 9, { dir: 0, spread: Math.PI * 2, speed: 26, life: 0.8 });
      }
      pops.update(dt);
    },
    draw(ctx) {
      if (!line.pts.length) return;
      const prog = clamp(t / DRAW);
      const s = easeInOutSine(prog) * line.total;
      const fade = t > DRAW + HOLD ? 1 - clamp((t - DRAW - HOLD) / FADE) : 1;

      // The gap left by the displacement.
      const ga = clamp((s - gapS) / (line.total * 0.08));
      if (ga > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${(0.4 * ga * fade).toFixed(3)})`;
        ctx.lineWidth = 0.75;
        ctx.strokeRect(gap.x + 0.5, gap.y + 0.5, gap.w * ga, gap.h);
        ctx.fillStyle = `rgba(255,255,255,${(0.05 * ga * fade).toFixed(3)})`;
        ctx.fillRect(gap.x, gap.y, gap.w * ga, gap.h);
      }

      // The order line once locked.
      if (lockedAt >= 0) {
        const k = easeInOutCubic(clamp((t - lockedAt) / 0.8));
        dotLine(ctx, entry.x, entry.y, lerp(entry.x, w * 0.97, k), entry.y, 4, 0.55 * fade);
      }

      strokeGlow(ctx, line.path(s), fade);
      const head = line.at(s);

      // Reticle: glides in during the retrace and tightens onto the entry.
      const ra = clamp((s - retraceS * 0.92) / (entryS - retraceS * 0.92));
      if (ra > 0) {
        const e = easeInOutCubic(ra);
        const from = { x: w * 0.86, y: buy ? h * 0.82 : h * 0.18 };
        const x = lerp(from.x, entry.x, e);
        const y = lerp(from.y, entry.y, e);
        const r = lerp(24, 8, e);
        const after = lockedAt >= 0 ? t - lockedAt : 0;
        reticle(ctx, x, y, r, (lockedAt >= 0 ? Math.max(0.45, 1 - after / 1.5) : clamp(ra * 3)) * fade);
        if (lockedAt >= 0) {
          drawPing(ctx, entry.x, entry.y, clamp(after / 0.9), 26, 0.8 * fade);
          drawGlow(ctx, entry.x, entry.y, 18, Math.max(0.25, 1 - after / 1) * 0.7 * fade);
          ctx.fillStyle = `rgba(255,255,255,${fade.toFixed(3)})`;
          ctx.fillRect(entry.x - 1.5, entry.y - 1.5, 3, 3);
        }
      }

      if (t < DRAW + HOLD) drawHead(ctx, head.x, head.y, fade, t);
      pops.draw(ctx, fade);
    },
  };
}
