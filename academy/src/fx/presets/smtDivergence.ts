/**
 * smtDivergence — Confluence (SMT & cross-pair). Two correlated markets drawn
 * together, one above the other. They move as one until the second swing: one
 * makes a higher high, the other fails with a lower high. The two highs are
 * joined in each panel, a dotted line links the panels, and both reverse.
 * Alternates bearish (at highs) and bullish (at lows) versions.
 */
import { clamp, drawGlow, easeInOutSine, rng, type FxInstance } from '../engine';
import { Pops, dotLine, drawPing, type Pt } from './common';

export function smtDivergence(): FxInstance {
  let w = 0;
  let h = 0;
  let A: Pt[] = [];
  let B: Pt[] = [];
  let k1 = 0; // index of the first extreme
  let k2 = 0; // index of the second extreme
  let bullish = false;
  let failB = true; // which market fails to confirm
  let firedAt = -1;
  const pops = new Pops();
  let t = 0;
  let seed = 5;
  const DRAW = 4.4;
  const HOLD = 1.4;
  const FADE = 1.0;
  const CYCLE = DRAW + HOLD + FADE;
  const x0 = () => w * 0.07;
  const x1 = () => w * 0.93;

  function generate() {
    const r = rng(seed++ * 6151);
    // Shared shape (values 0..1, 1 = high), then a divergence at the second high.
    const keys = [0.18, 0.72, 0.4, 0.82, 0.12];
    const keyX = [0, 0.3, 0.48, 0.7, 1];
    const n = 25;
    const base: number[] = [];
    const xs: number[] = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      let j = 0;
      while (j < keyX.length - 2 && u > keyX[j + 1]) j++;
      const f = (u - keyX[j]) / (keyX[j + 1] - keyX[j]);
      base.push(keys[j] + (keys[j + 1] - keys[j]) * easeInOutSine(clamp(f)) + (r() - 0.5) * 0.07);
      xs.push(u);
    }
    k1 = Math.round(0.3 * (n - 1));
    k2 = Math.round(0.7 * (n - 1));
    const a = base.slice();
    const b = base.map((v) => v + (r() - 0.5) * 0.04);
    // Clean the extremes, then diverge: A higher, B lower.
    a[k1] = 0.74;
    b[k1] = 0.76;
    a[k2] = 0.92;
    b[k2] = 0.62;
    for (const d of [-1, 1]) {
      a[k2 + d] = Math.min(a[k2 + d], 0.8);
      b[k2 + d] = Math.min(b[k2 + d], 0.56);
      a[k1 + d] = Math.min(a[k1 + d], 0.66);
      b[k1 + d] = Math.min(b[k1 + d], 0.68);
    }
    failB = r() < 0.5;
    if (!failB) {
      // Swap which market leads.
      for (let i = 0; i < n; i++) [a[i], b[i]] = [b[i], a[i]];
    }
    const flip = (v: number) => (bullish ? 1 - v : v);
    const panel = (vals: number[], top: number, height: number) =>
      vals.map((v, i) => ({ x: x0() + (x1() - x0()) * xs[i], y: top + height * (1 - flip(v)) }));
    A = panel(a, h * 0.1, h * 0.33);
    B = panel(b, h * 0.57, h * 0.33);
    firedAt = -1;
  }

  function strokeUpTo(ctx: CanvasRenderingContext2D, P: Pt[], xh: number, alpha: number) {
    const path = new Path2D();
    path.moveTo(P[0].x, P[0].y);
    let hy = P[0].y;
    for (let i = 1; i < P.length; i++) {
      if (P[i].x <= xh) {
        path.lineTo(P[i].x, P[i].y);
        hy = P[i].y;
      } else {
        const f = (xh - P[i - 1].x) / (P[i].x - P[i - 1].x);
        hy = P[i - 1].y + (P[i].y - P[i - 1].y) * f;
        path.lineTo(xh, hy);
        break;
      }
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(255,255,255,0.85)';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke(path);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 1;
    ctx.stroke(path);
    ctx.restore();
    return hy;
  }

  function dashed(ctx: CanvasRenderingContext2D, p: Pt, q: Pt, k: number, alpha: number) {
    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + (q.x - p.x) * k, p.y + (q.y - p.y) * k);
    ctx.stroke();
    ctx.restore();
  }

  return {
    settleTime: DRAW + 0.6,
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
        bullish = !bullish;
        pops.clear();
        generate();
      }
      const xh = x0() + (x1() - x0()) * easeInOutSine(clamp(t / DRAW));
      if (firedAt < 0 && A.length && xh >= A[k2].x) {
        firedAt = t;
        const failing = failB ? B : A;
        pops.burst(failing[k2].x, failing[k2].y, 8, { dir: bullish ? Math.PI / 2 : -Math.PI / 2, speed: 22, life: 0.9 });
      }
      pops.update(dt);
    },
    draw(ctx) {
      if (!A.length) return;
      const prog = clamp(t / DRAW);
      const xh = x0() + (x1() - x0()) * easeInOutSine(prog);
      const fade = t > DRAW + HOLD ? 1 - clamp((t - DRAW - HOLD) / FADE) : 1;

      // Panel guides.
      dotLine(ctx, x0(), h * 0.5, x1(), h * 0.5, 6, 0.1);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x0() - 6, h * 0.1, 1, h * 0.33);
      ctx.fillRect(x0() - 6, h * 0.57, 1, h * 0.33);

      // Divergence marks: highs joined within each panel, panels linked.
      if (firedAt >= 0) {
        const since = t - firedAt;
        const k = clamp(since / 0.6);
        dashed(ctx, A[k1], A[k2], k, 0.6 * fade);
        dashed(ctx, B[k1], B[k2], k, 0.6 * fade);
        const lk = clamp((since - 0.3) / 0.6);
        if (lk > 0) dotLine(ctx, A[k2].x, A[k2].y, A[k2].x, A[k2].y + (B[k2].y - A[k2].y) * lk, 4, 0.45 * fade);
        drawPing(ctx, A[k2].x, A[k2].y, clamp(since / 1.1), 20, 0.7 * fade);
        drawPing(ctx, B[k2].x, B[k2].y, clamp((since - 0.15) / 1.1), 20, 0.7 * fade);
        const glow = Math.max(0.2, 1 - since / 1.2);
        drawGlow(ctx, A[k2].x, A[k2].y, 14, 0.6 * glow * fade);
        drawGlow(ctx, B[k2].x, B[k2].y, 14, 0.6 * glow * fade);
        ctx.fillStyle = `rgba(255,255,255,${(0.9 * fade).toFixed(3)})`;
        for (const p of [A[k1], A[k2], B[k1], B[k2]]) ctx.fillRect(p.x - 1.2, p.y - 1.2, 2.4, 2.4);
      }

      const ya = strokeUpTo(ctx, A, xh, fade);
      const yb = strokeUpTo(ctx, B, xh, fade);
      if (t < DRAW + HOLD) {
        const pulse = 0.85 + Math.sin(t * 6) * 0.15;
        for (const y of [ya, yb]) {
          drawGlow(ctx, xh, y, 14, 0.7 * fade * pulse);
          ctx.fillStyle = `rgba(255,255,255,${fade.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(xh, y, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      pops.draw(ctx, fade);
    },
  };
}
