/**
 * steppedLine — a glowing white stepped equity line that draws left to right,
 * holds, fades and redraws. Tiny dots pop above each step as the head passes.
 */
import { clamp, drawDots, drawGlow, easeInOutSine, rng, type FxInstance } from '../engine';

interface Pop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
}

export function steppedLine(): FxInstance {
  let w = 0;
  let h = 0;
  let pts: { x: number; y: number }[] = [];
  let seg: number[] = []; // cumulative length
  let total = 1;
  let stepCorners: { x: number; y: number; s: number; up: boolean; fired: boolean }[] = [];
  let ghost: { x: number; y: number }[] = [];
  const pops: Pop[] = [];
  let t = 0;
  let seed = 7;
  const DRAW = 3.8;
  const HOLD = 1.4;
  const FADE = 1.1;
  const CYCLE = DRAW + HOLD + FADE;

  function generate() {
    const r = rng(seed++ * 9973);
    const steps = 9 + Math.floor(r() * 4);
    const padX = w * 0.08;
    const padTop = h * 0.2;
    const padBot = h * 0.16;
    let v = 0;
    const vals = [0];
    for (let i = 0; i < steps; i++) {
      const win = r() < 0.64;
      v += win ? 0.8 + r() * 1.8 : -(0.6 + r() * 0.5);
      vals.push(v);
    }
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || 1;
    const yOf = (val: number) => h - padBot - ((val - min) / span) * (h - padTop - padBot);
    const dxStep = (w - padX * 2) / steps;
    ghost = pts;
    pts = [];
    stepCorners = [];
    let x = padX;
    let y = yOf(vals[0]);
    pts.push({ x, y });
    for (let i = 1; i < vals.length; i++) {
      const nx = padX + dxStep * i + (r() - 0.5) * dxStep * 0.35;
      pts.push({ x: nx, y });
      const ny = yOf(vals[i]);
      pts.push({ x: nx, y: ny });
      x = nx;
      y = ny;
    }
    pts.push({ x: w - padX * 0.6, y });
    seg = [0];
    for (let i = 1; i < pts.length; i++) seg.push(seg[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    total = seg[seg.length - 1] || 1;
    // Corners at the top of each vertical move
    for (let i = 1; i < pts.length - 1; i += 2) {
      const a = pts[i];
      const b = pts[i + 1];
      if (!b) break;
      stepCorners.push({ x: b.x, y: b.y, s: seg[i + 1], up: b.y < a.y, fired: false });
    }
  }

  function pointAt(s: number) {
    let i = 1;
    while (i < seg.length - 1 && seg[i] < s) i++;
    const s0 = seg[i - 1];
    const s1 = seg[i];
    const k = s1 > s0 ? (s - s0) / (s1 - s0) : 0;
    return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k, i };
  }

  function spawn(x: number, y: number, up: boolean) {
    const n = up ? 4 + Math.floor(Math.random() * 3) : 2;
    for (let k = 0; k < n; k++) {
      const max = 0.7 + Math.random() * 0.7;
      pops.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y - 2,
        vx: (Math.random() - 0.5) * 10,
        vy: -(10 + Math.random() * (up ? 26 : 10)),
        life: 0,
        max,
        r: 0.6 + Math.random() * 0.9,
      });
    }
  }

  const pxs = new Float32Array(256);
  const pys = new Float32Array(256);
  const pas = new Float32Array(256);
  const prs = new Float32Array(256);

  return {
    settleTime: DRAW + 0.3,
    fps: 60,
    resize(nw, nh) {
      w = nw;
      h = nh;
      ghost = [];
      generate();
      ghost = [];
      t = 0;
      stepCorners.forEach((c) => (c.fired = false));
    },
    update(dt) {
      t += dt;
      if (t >= CYCLE) {
        t -= CYCLE;
        generate();
      }
      const prog = clamp(t / DRAW);
      const s = easeInOutSine(prog) * total;
      for (const c of stepCorners) {
        if (!c.fired && s >= c.s) {
          c.fired = true;
          spawn(c.x, c.y, c.up);
        }
      }
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i];
        p.life += dt;
        p.vy *= 1 - dt * 1.6;
        p.vx *= 1 - dt * 1.2;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life > p.max) pops.splice(i, 1);
      }
    },
    draw(ctx) {
      if (!pts.length) return;
      const prog = clamp(t / DRAW);
      const s = easeInOutSine(prog) * total;
      const fade = t > DRAW + HOLD ? 1 - clamp((t - DRAW - HOLD) / FADE) : 1;

      // Faint baseline dots
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      const baseY = h * 0.86;
      for (let x = w * 0.08; x < w * 0.94; x += 6) ctx.fillRect(x, baseY, 1, 1);

      // Previous line ghost, very faint
      if (ghost.length && fade === 1 && prog < 0.9) {
        ctx.strokeStyle = `rgba(255,255,255,${0.06 * (1 - prog)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ghost.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
      }

      // The line, drawn up to s
      const head = pointAt(s);
      ctx.lineJoin = 'miter';
      ctx.lineCap = 'square';
      const path = new Path2D();
      path.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < head.i; i++) path.lineTo(pts[i].x, pts[i].y);
      path.lineTo(head.x, head.y);

      ctx.save();
      ctx.globalAlpha = fade;
      ctx.shadowColor = 'rgba(255,255,255,0.85)';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2.2;
      ctx.stroke(path);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 1.1;
      ctx.stroke(path);
      ctx.restore();

      // Step nodes
      ctx.fillStyle = `rgba(255,255,255,${0.7 * fade})`;
      for (const c of stepCorners) if (c.fired) ctx.fillRect(c.x - 1.2, c.y - 1.2, 2.4, 2.4);

      // Glowing head
      if (prog < 1 || t < DRAW + HOLD) {
        const pulse = 0.85 + Math.sin(t * 6) * 0.15;
        drawGlow(ctx, head.x, head.y, 16, 0.75 * fade * pulse);
        ctx.fillStyle = `rgba(255,255,255,${fade})`;
        ctx.beginPath();
        ctx.arc(head.x, head.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pops
      const n = Math.min(pops.length, 256);
      for (let i = 0; i < n; i++) {
        const p = pops[i];
        const k = p.life / p.max;
        pxs[i] = p.x;
        pys[i] = p.y;
        pas[i] = (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85) * 0.95 * fade;
        prs[i] = p.r;
      }
      drawDots(ctx, n, pxs, pys, pas, prs);
    },
  };
}
