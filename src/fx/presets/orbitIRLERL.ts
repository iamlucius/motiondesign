/**
 * orbitIRLERL — a small inner cluster (internal range liquidity) and a thin
 * outer ring (external range liquidity). Single particles travel outward
 * from inner to outer and back, in a slow loop.
 */
import { drawDots, drawGlow, easeInOutCubic, type FxInstance } from '../engine';

interface Traveler {
  fromA: number;
  fromR: number;
  toA: number;
  toR: number;
  bend: number;
  t: number;
  dur: number;
  out: boolean;
  trail: { x: number; y: number }[];
}

export function orbitIRLERL(): FxInstance {
  let w = 0;
  let h = 0;
  let cx = 0;
  let cy = 0;
  let R = 0; // ring radius
  let r = 0; // cluster radius
  const INNER = 70;
  const OUTER = 170;
  // inner cluster particles (polar, slowly orbiting)
  const ia = new Float32Array(INNER);
  const ir = new Float32Array(INNER);
  const iw = new Float32Array(INNER);
  const ip = new Float32Array(INNER);
  const ial = new Float32Array(INNER);
  // ring
  const oa = new Float32Array(OUTER);
  const oj = new Float32Array(OUTER);
  const oal = new Float32Array(OUTER);
  const oflash = new Float32Array(OUTER);
  let iflash = 0;

  const N = INNER + OUTER;
  const xs = new Float32Array(N);
  const ys = new Float32Array(N);
  const as = new Float32Array(N);
  const rs = new Float32Array(N);

  const travelers: Traveler[] = [];
  let t = 0;
  let nextSpawn = 0.3;
  let outward = true;

  for (let i = 0; i < INNER; i++) {
    // Gaussian-ish radius
    const g = (Math.random() + Math.random() + Math.random()) / 3;
    ia[i] = Math.random() * Math.PI * 2;
    ir[i] = Math.abs(g - 0.5) * 2;
    iw[i] = (Math.random() - 0.5) * 0.6;
    ip[i] = Math.random() * Math.PI * 2;
    ial[i] = 0.35 + Math.random() * 0.65;
  }
  for (let i = 0; i < OUTER; i++) {
    oa[i] = (i / OUTER) * Math.PI * 2 + (Math.random() - 0.5) * 0.02;
    oj[i] = (Math.random() - 0.5) * 2;
    oal[i] = 0.3 + Math.random() * 0.6;
  }
  let ringRot = 0;

  function spawn() {
    const toA = Math.random() * Math.PI * 2;
    const fromA = Math.random() * Math.PI * 2;
    const tr: Traveler = outward
      ? { fromA, fromR: Math.random() * 0.6, toA, toR: 1, bend: (Math.random() - 0.5) * 1.2, t: 0, dur: 1.8 + Math.random() * 0.8, out: true, trail: [] }
      : { fromA: toA, fromR: 1, toA: fromA, toR: Math.random() * 0.5, bend: (Math.random() - 0.5) * 1.2, t: 0, dur: 2 + Math.random() * 0.8, out: false, trail: [] };
    // Mostly outward with a slow alternating rhythm.
    outward = Math.random() < (outward ? 0.45 : 0.7);
    travelers.push(tr);
  }

  function travelerPos(tr: Traveler) {
    const k = easeInOutCubic(Math.min(1, tr.t / tr.dur));
    const fromRad = tr.fromR === 1 ? R : tr.fromR * r;
    const toRad = tr.toR === 1 ? R : tr.toR * r;
    const fa = tr.fromA + (tr.fromR === 1 ? ringRot : 0);
    const ta = tr.toA + (tr.toR === 1 ? ringRot : 0);
    const x0 = cx + Math.cos(fa) * fromRad;
    const y0 = cy + Math.sin(fa) * fromRad;
    const x1 = cx + Math.cos(ta) * toRad;
    const y1 = cy + Math.sin(ta) * toRad;
    // Quadratic bezier with a perpendicular bend
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    const nx = -(y1 - y0);
    const ny = x1 - x0;
    const c1x = mx + nx * tr.bend * 0.35;
    const c1y = my + ny * tr.bend * 0.35;
    const u = 1 - k;
    return { x: u * u * x0 + 2 * u * k * c1x + k * k * x1, y: u * u * y0 + 2 * u * k * c1y + k * k * y1, k };
  }

  return {
    settleTime: 3,
    fps: 60,
    resize(nw, nh) {
      w = nw;
      h = nh;
      cx = w / 2;
      cy = h / 2;
      const m = Math.min(w, h);
      R = m * 0.42;
      r = m * 0.11;
    },
    update(dt) {
      t += dt;
      ringRot += dt * 0.05;
      for (let i = 0; i < INNER; i++) ia[i] += dt * (0.25 + iw[i]);
      for (let i = 0; i < OUTER; i++) if (oflash[i] > 0) oflash[i] = Math.max(0, oflash[i] - dt * 1.4);
      if (iflash > 0) iflash = Math.max(0, iflash - dt * 1.2);
      nextSpawn -= dt;
      if (nextSpawn <= 0) {
        spawn();
        nextSpawn = 0.55 + Math.random() * 0.75;
      }
      for (let i = travelers.length - 1; i >= 0; i--) {
        const tr = travelers[i];
        tr.t += dt;
        const p = travelerPos(tr);
        tr.trail.push({ x: p.x, y: p.y });
        if (tr.trail.length > 14) tr.trail.shift();
        if (tr.t >= tr.dur) {
          if (tr.toR === 1) {
            // Flash the nearest ring dots
            const a = ((tr.toA % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
            const idx = Math.round((a / (Math.PI * 2)) * OUTER) % OUTER;
            for (let d = -3; d <= 3; d++) oflash[(idx + d + OUTER) % OUTER] = Math.max(oflash[(idx + d + OUTER) % OUTER], 1 - Math.abs(d) * 0.25);
          } else iflash = 1;
          travelers.splice(i, 1);
        }
      }
    },
    draw(ctx) {
      let n = 0;
      const breathe = 1 + Math.sin(t * 0.8) * 0.06;
      for (let i = 0; i < INNER; i++) {
        const rr = ir[i] * r * breathe;
        xs[n] = cx + Math.cos(ia[i]) * rr;
        ys[n] = cy + Math.sin(ia[i]) * rr * 0.96;
        as[n] = Math.min(1, ial[i] * (0.85 + Math.sin(t * 2 + ip[i]) * 0.15) + iflash * 0.25);
        rs[n] = 0.7 + ial[i] * 0.5;
        n++;
      }
      for (let i = 0; i < OUTER; i++) {
        const a = oa[i] + ringRot;
        const rr = R + oj[i] * 1.6;
        xs[n] = cx + Math.cos(a) * rr;
        ys[n] = cy + Math.sin(a) * rr;
        as[n] = Math.min(1, oal[i] + oflash[i] * 0.6);
        rs[n] = 0.55 + oflash[i] * 0.5;
        n++;
      }
      drawDots(ctx, n, xs, ys, as, rs);

      // Faint guide circles
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.66, 0, Math.PI * 2);
      ctx.stroke();

      // Inner glow
      drawGlow(ctx, cx, cy, r * 2.4, 0.18 + iflash * 0.25);

      // Travelers with trails
      for (const tr of travelers) {
        const len = tr.trail.length;
        for (let k = 0; k < len; k++) {
          const p = tr.trail[k];
          const a = (k / len) * 0.5;
          ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
          ctx.fillRect(p.x - 0.6, p.y - 0.6, 1.2, 1.2);
        }
        const head = tr.trail[len - 1];
        if (head) {
          drawGlow(ctx, head.x, head.y, 8, 0.6);
          ctx.fillStyle = '#fff';
          ctx.fillRect(head.x - 1, head.y - 1, 2, 2);
        }
      }
    },
  };
}
