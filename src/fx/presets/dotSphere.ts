/**
 * dotSphere — a slowly rotating sphere of scattered white dots, like a coin
 * or globe of particles. Occasionally dots drift inward (spend) or burst
 * outward (payout).
 */
import { drawDots, drawGlow, type FxInstance } from '../engine';

interface Drift {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  inward: boolean;
}

export function dotSphere(): FxInstance {
  const N = 460;
  const px = new Float32Array(N);
  const py = new Float32Array(N);
  const pz = new Float32Array(N);
  const pal = new Float32Array(N);
  // Fibonacci sphere + a slight jitter for a "scattered" feel
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const th = golden * i;
    const j = 1 + (Math.random() - 0.5) * 0.06;
    px[i] = Math.cos(th) * rad * j;
    py[i] = y * j;
    pz[i] = Math.sin(th) * rad * j;
    pal[i] = 0.55 + Math.random() * 0.45;
  }
  // Equatorial band (the "coin edge")
  const B = 90;
  const bx = new Float32Array(B);
  const bz = new Float32Array(B);
  for (let i = 0; i < B; i++) {
    const a = (i / B) * Math.PI * 2;
    bx[i] = Math.cos(a) * 1.18;
    bz[i] = Math.sin(a) * 1.18;
  }

  const drifts: Drift[] = [];
  const MAXD = 80;
  const TOTAL = N + B + MAXD;
  const xs = new Float32Array(TOTAL);
  const ys = new Float32Array(TOTAL);
  const as = new Float32Array(TOTAL);
  const rs = new Float32Array(TOTAL);

  let w = 0;
  let h = 0;
  let R = 0;
  let rot = 0;
  let t = 0;
  let nextEvent = 1.2;
  let pulse = 0;
  const tilt = 0.38;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);

  function randomDir() {
    const u = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    return [Math.cos(a) * s, u, Math.sin(a) * s];
  }

  function event() {
    if (Math.random() < 0.55) {
      // spend: dots drift in from outside
      const k = 5 + Math.floor(Math.random() * 5);
      const [dx, dy, dz] = randomDir();
      for (let i = 0; i < k && drifts.length < MAXD; i++) {
        const j = 0.25;
        const ex = dx + (Math.random() - 0.5) * j;
        const ey = dy + (Math.random() - 0.5) * j;
        const ez = dz + (Math.random() - 0.5) * j;
        const d = 1.9 + Math.random() * 0.4;
        drifts.push({ x: ex * d, y: ey * d, z: ez * d, vx: -ex * 0.55, vy: -ey * 0.55, vz: -ez * 0.55, life: 0, max: 2.2 + Math.random() * 0.6, inward: true });
      }
    } else {
      // payout: a burst outward from the surface
      const k = 8 + Math.floor(Math.random() * 8);
      const [dx, dy, dz] = randomDir();
      for (let i = 0; i < k && drifts.length < MAXD; i++) {
        const j = 0.5;
        const ex = dx + (Math.random() - 0.5) * j;
        const ey = dy + (Math.random() - 0.5) * j;
        const ez = dz + (Math.random() - 0.5) * j;
        const l = Math.hypot(ex, ey, ez);
        const sp = 0.8 + Math.random() * 1.1;
        drifts.push({ x: ex / l, y: ey / l, z: ez / l, vx: (ex / l) * sp, vy: (ey / l) * sp, vz: (ez / l) * sp, life: 0, max: 1.1 + Math.random() * 0.7, inward: false });
      }
      pulse = 1;
    }
  }

  const project = (x: number, y: number, z: number, cr: number, sr: number) => {
    // rotate around Y
    const x1 = x * cr + z * sr;
    const z1 = -x * sr + z * cr;
    // tilt around X
    const y2 = y * ct - z1 * st;
    const z2 = y * st + z1 * ct;
    const f = 3.2;
    const s = f / (f - z2);
    return { sx: x1 * s, sy: y2 * s, z: z2 };
  };

  return {
    settleTime: 2,
    fps: 60,
    resize(nw, nh) {
      w = nw;
      h = nh;
      R = Math.min(w, h) * 0.3;
    },
    update(dt) {
      t += dt;
      rot += dt * 0.32;
      pulse = Math.max(0, pulse - dt * 1.5);
      nextEvent -= dt;
      if (nextEvent <= 0) {
        event();
        nextEvent = 1.3 + Math.random() * 1.6;
      }
      for (let i = drifts.length - 1; i >= 0; i--) {
        const d = drifts[i];
        d.life += dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        if (!d.inward) {
          d.vx *= 1 + dt * 0.4;
          d.vy *= 1 + dt * 0.4;
          d.vz *= 1 + dt * 0.4;
        }
        if (d.life > d.max || (d.inward && Math.hypot(d.x, d.y, d.z) < 0.95)) drifts.splice(i, 1);
      }
    },
    draw(ctx) {
      const cx = w / 2;
      const cy = h / 2;
      const cr = Math.cos(rot);
      const sr = Math.sin(rot);
      let n = 0;
      const scale = R * (1 + pulse * 0.015);
      for (let i = 0; i < N; i++) {
        const p = project(px[i], py[i], pz[i], cr, sr);
        const depth = (p.z + 1) / 2; // 0 back .. 1 front
        xs[n] = cx + p.sx * scale;
        ys[n] = cy + p.sy * scale;
        as[n] = pal[i] * (0.18 + depth * 0.82);
        rs[n] = 0.5 + depth * 0.75;
        n++;
      }
      for (let i = 0; i < B; i++) {
        const p = project(bx[i], 0, bz[i], cr * 0.6 - sr * 0.8, sr * 0.6 + cr * 0.8);
        const depth = (p.z / 1.18 + 1) / 2;
        xs[n] = cx + p.sx * scale;
        ys[n] = cy + p.sy * scale;
        as[n] = 0.12 + depth * 0.4;
        rs[n] = 0.45 + depth * 0.4;
        n++;
      }
      for (const d of drifts) {
        const p = project(d.x, d.y, d.z, cr, sr);
        const k = d.life / d.max;
        const fade = d.inward ? Math.min(1, k * 3) * (1 - Math.max(0, k - 0.75) * 4) : 1 - k;
        xs[n] = cx + p.sx * scale;
        ys[n] = cy + p.sy * scale;
        as[n] = Math.max(0, Math.min(1, fade * 0.95));
        rs[n] = 0.8;
        n++;
      }
      drawGlow(ctx, cx, cy, R * 1.25, 0.08 + pulse * 0.08);
      drawDots(ctx, n, xs, ys, as, rs);
      // a few glowing dots on the front face
      for (let i = 0; i < N; i += 37) {
        const p = project(px[i], py[i], pz[i], cr, sr);
        if (p.z > 0.55) drawGlow(ctx, cx + p.sx * scale, cy + p.sy * scale, 5, 0.35 * pal[i]);
      }
    },
  };
}
