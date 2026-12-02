/**
 * tfAlign — Timeframe alignment. Three concentric rings of dots (higher,
 * intermediate and lower timeframe), each with its own marker turning at its
 * own pace. Every few seconds the markers converge onto one bearing: a beam
 * runs from the centre through all three, the rings brighten, and they drift
 * apart again.
 */
import { clamp, drawDots, drawGlow, easeInOutCubic, type FxInstance } from '../engine';
import { drawPing } from './common';

export function tfAlign(): FxInstance {
  let w = 0;
  let h = 0;
  let cx = 0;
  let cy = 0;
  let radii = [0, 0, 0];
  const counts = [150, 104, 60];
  const speeds = [0.35, -0.8, 1.6];
  const N = counts[0] + counts[1] + counts[2];
  const xs = new Float32Array(N);
  const ys = new Float32Array(N);
  const as = new Float32Array(N);
  const rs = new Float32Array(N);
  const jit = new Float32Array(N).map(() => (Math.random() - 0.5) * 1.4);
  const base = new Float32Array(N).map(() => 0.25 + Math.random() * 0.45);
  let offsets = [2.1, -1.4, 2.8];
  let t = 0;
  let cycleT = 0;
  let pinged = false;
  let bearing = -Math.PI / 2;
  const CYCLE = 6.2;
  const CONVERGE = 2.4;
  const HOLD = 1.5;

  const alignAmount = (c: number) => {
    if (c < CONVERGE) return easeInOutCubic(c / CONVERGE);
    if (c < CONVERGE + HOLD) return 1;
    return 1 - easeInOutCubic(clamp((c - CONVERGE - HOLD) / (CYCLE - CONVERGE - HOLD)));
  };

  function newCycle() {
    offsets = [0, 1, 2].map((i) => (1.2 + Math.random() * 2) * (Math.random() < 0.5 ? -1 : 1) * (1 + i * 0.4));
    bearing += 0.9 + Math.random() * 1.4;
    pinged = false;
  }

  function angleOf(i: number, e: number) {
    // Apart: each ring turns at its own pace from its own offset. Aligned: all on the bearing.
    const free = bearing + offsets[i] + speeds[i] * (cycleT - CONVERGE);
    return free * (1 - e) + bearing * e;
  }

  return {
    settleTime: CONVERGE + 0.6,
    fps: 60,
    resize(nw, nh) {
      w = nw;
      h = nh;
      cx = w / 2;
      cy = h / 2;
      const m = Math.min(w, h);
      radii = [m * 0.44, m * 0.3, m * 0.16];
    },
    update(dt) {
      t += dt;
      cycleT += dt;
      if (cycleT >= CYCLE) {
        cycleT -= CYCLE;
        newCycle();
      }
      if (!pinged && cycleT >= CONVERGE) pinged = true;
    },
    draw(ctx) {
      const e = alignAmount(cycleT);
      const aligned = cycleT >= CONVERGE - 0.05 && cycleT < CONVERGE + HOLD;
      const angles = [0, 1, 2].map((i) => angleOf(i, e));
      let n = 0;
      for (let ring = 0; ring < 3; ring++) {
        const R = radii[ring];
        const c = counts[ring];
        const spin = t * 0.04 * (ring % 2 ? -1 : 1);
        for (let k = 0; k < c; k++) {
          const a = (k / c) * Math.PI * 2 + spin;
          const rr = R + jit[n] * (1 + ring * 0.2);
          xs[n] = cx + Math.cos(a) * rr;
          ys[n] = cy + Math.sin(a) * rr;
          // Brighten near the marker.
          let d = Math.abs(((a - angles[ring]) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          if (d > Math.PI) d = Math.PI * 2 - d;
          const near = Math.max(0, 1 - d / 0.55);
          as[n] = Math.min(1, base[n] * (0.75 + e * 0.35) + near * 0.5);
          rs[n] = 0.55 + near * 0.45;
          n++;
        }
      }

      // Beam through all three when aligned.
      const beam = clamp((e - 0.85) / 0.15);
      if (beam > 0) {
        const bx = cx + Math.cos(bearing) * (radii[0] + 8);
        const by = cy + Math.sin(bearing) * (radii[0] + 8);
        const g = ctx.createLinearGradient(cx, cy, bx, by);
        g.addColorStop(0, `rgba(255,255,255,${(0.75 * beam).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.save();
        ctx.shadowColor = 'rgba(255,255,255,0.9)';
        ctx.shadowBlur = 10;
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.restore();
      }

      drawDots(ctx, n, xs, ys, as, rs);
      drawGlow(ctx, cx, cy, radii[2] * 1.2, 0.08 + e * 0.18);
      ctx.fillStyle = `rgba(255,255,255,${(0.5 + e * 0.5).toFixed(3)})`;
      ctx.fillRect(cx - 1.2, cy - 1.2, 2.4, 2.4);

      // Markers.
      for (let ring = 0; ring < 3; ring++) {
        const x = cx + Math.cos(angles[ring]) * radii[ring];
        const y = cy + Math.sin(angles[ring]) * radii[ring];
        drawGlow(ctx, x, y, 10 + ring * -2 + 4, 0.55 + beam * 0.35);
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x, y, 1.9 - ring * 0.25, 0, Math.PI * 2);
        ctx.fill();
        if (aligned) drawPing(ctx, x, y, clamp((cycleT - CONVERGE + ring * 0.12) / 1.1), 18, 0.55);
      }
    },
  };
}
