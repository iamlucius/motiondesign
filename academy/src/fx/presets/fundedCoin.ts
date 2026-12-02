/**
 * fundedCoin — Getting funded (the bonus card). A coin of dots with a raised
 * rim and a star at its centre. It rests facing you, catches a sheen that
 * sweeps across its face, then turns over. Glints twinkle around it and
 * motes drift upward.
 */
import { clamp, drawDots, drawGlow, easeInOutCubic, type FxInstance } from '../engine';
import { drawGlint } from './common';

interface Glint {
  x: number; // in coin radii, relative to centre
  y: number;
  life: number;
  max: number;
  size: number;
}

interface Mote {
  x: number;
  y: number;
  v: number;
  life: number;
  max: number;
}

function inStar(x: number, y: number, outer = 0.46, inner = 0.19) {
  // Point-in-polygon for a five-pointed star, pointing up.
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? inner : outer;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export function fundedCoin(): FxInstance {
  // Face: a Fibonacci disc; the star and an inner ring are raised (brighter).
  const F = 620;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const fx = new Float32Array(F);
  const fy = new Float32Array(F);
  const fa = new Float32Array(F);
  const fr = new Float32Array(F);
  for (let i = 0; i < F; i++) {
    const r = Math.sqrt((i + 0.5) / F) * 0.86;
    const a = i * golden;
    fx[i] = Math.cos(a) * r;
    fy[i] = Math.sin(a) * r;
    const star = inStar(fx[i], fy[i]);
    const ring = r > 0.66 && r < 0.72;
    fa[i] = star ? 0.95 : ring ? 0.7 : 0.22 + Math.random() * 0.2;
    fr[i] = star ? 0.95 : ring ? 0.75 : 0.55;
  }
  // Rim: two rows of dots.
  const RIM = 130;
  const N = F + RIM * 3;
  const xs = new Float32Array(N);
  const ys = new Float32Array(N);
  const as = new Float32Array(N);
  const rs = new Float32Array(N);

  let w = 0;
  let h = 0;
  let R = 0;
  let t = 0;
  const glints: Glint[] = [];
  const motes: Mote[] = [];
  let nextGlint = 0.4;
  let nextMote = 0;
  let lastPeriod = -1;
  const PERIOD = 5;
  const REST = 0.56; // share of each period spent facing

  function spinAngle() {
    const k = Math.floor(t / PERIOD);
    const u = (t % PERIOD) / PERIOD;
    const turn = u < REST ? 0 : easeInOutCubic((u - REST) / (1 - REST));
    return Math.PI * (k + turn) + Math.sin(t * 1.3) * 0.12;
  }

  return {
    settleTime: 0.9,
    fps: 60,
    resize(nw, nh) {
      w = nw;
      h = nh;
      R = Math.min(w, h) * 0.32;
    },
    update(dt) {
      t += dt;
      const period = Math.floor(t / PERIOD);
      if (period !== lastPeriod) {
        lastPeriod = period;
        // A glint on the rim as the sheen leaves the face.
        glints.push({ x: 0.72, y: -0.7, life: -0.95, max: 0.9, size: 1.25 });
      }
      nextGlint -= dt;
      if (nextGlint <= 0) {
        nextGlint = 0.3 + Math.random() * 0.5;
        const a = Math.random() * Math.PI * 2;
        const d = 1.15 + Math.random() * 0.45;
        glints.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, life: 0, max: 0.7 + Math.random() * 0.6, size: 0.5 + Math.random() * 0.6 });
      }
      for (let i = glints.length - 1; i >= 0; i--) {
        glints[i].life += dt;
        if (glints[i].life > glints[i].max) glints.splice(i, 1);
      }
      nextMote -= dt;
      if (nextMote <= 0 && motes.length < 40) {
        nextMote = 0.12 + Math.random() * 0.2;
        motes.push({ x: (Math.random() - 0.5) * 2.4, y: 1.2 + Math.random() * 0.4, v: 0.18 + Math.random() * 0.25, life: 0, max: 2.4 + Math.random() * 1.6 });
      }
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        m.life += dt;
        m.y -= m.v * dt;
        m.x += Math.sin(t * 1.5 + i) * 0.02 * dt;
        if (m.life > m.max) motes.splice(i, 1);
      }
    },
    draw(ctx) {
      const cx = w / 2;
      const cy = h / 2;
      const ang = spinAngle();
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      const face = 0.4 + 0.6 * Math.abs(c);
      // Sheen: a diagonal band crossing the face early in each rest.
      const u = (t % PERIOD) / PERIOD;
      const sweep = -1.7 + clamp(u / 0.22) * 3.4;
      const sheenOn = u < 0.24;

      drawGlow(ctx, cx, cy, R * 1.7, 0.1);

      let n = 0;
      for (let i = 0; i < F; i++) {
        xs[n] = cx + fx[i] * R * c;
        ys[n] = cy + fy[i] * R;
        let a = fa[i] * face;
        if (sheenOn) {
          const d = fx[i] * Math.sign(c || 1) + fy[i] * 0.7 - sweep;
          a += Math.max(0, 1 - Math.abs(d) / 0.2) * 0.6;
        }
        as[n] = Math.min(1, a);
        rs[n] = fr[i] * (0.7 + 0.3 * Math.abs(c));
        n++;
      }
      // Rim (front), rim (back, offset by the coin's thickness), and an edge row.
      const thick = R * 0.1;
      for (let k = 0; k < RIM; k++) {
        const a = (k / RIM) * Math.PI * 2;
        const x = Math.cos(a);
        const y = Math.sin(a);
        xs[n] = cx + x * R * c;
        ys[n] = cy + y * R;
        as[n] = 0.85 * (0.55 + 0.45 * Math.abs(c));
        rs[n] = 0.9;
        n++;
        xs[n] = cx + x * R * c + thick * sn;
        ys[n] = cy + y * R;
        as[n] = 0.35 * Math.abs(sn);
        rs[n] = 0.7;
        n++;
        xs[n] = cx + x * R * 0.93 * c;
        ys[n] = cy + y * R * 0.93;
        as[n] = 0.45 * face;
        rs[n] = 0.6;
        n++;
      }
      drawDots(ctx, n, xs, ys, as, rs);

      // Glints and motes.
      for (const g of glints) {
        if (g.life < 0) continue;
        const k = g.life / g.max;
        const a = Math.sin(k * Math.PI);
        drawGlint(ctx, cx + g.x * R, cy + g.y * R, 5 * g.size * (0.6 + a * 0.6), a * 0.9);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (const m of motes) {
        const k = m.life / m.max;
        const a = Math.sin(k * Math.PI) * 0.7;
        ctx.globalAlpha = a;
        ctx.fillRect(cx + m.x * R - 0.6, cy + m.y * R - 0.6, 1.2, 1.2);
      }
      ctx.globalAlpha = 1;
    },
  };
}
