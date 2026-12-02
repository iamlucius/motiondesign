/**
 * Shared drawing helpers for the lesson presets: a measured polyline that can
 * be drawn up to a distance, the glowing white stroke used across the app,
 * small particle "pops", and dotted guides.
 */
import { drawDots, drawGlow } from '../engine';

export interface Pt {
  x: number;
  y: number;
}

/** A polyline measured by length, so it can be drawn progressively. */
export class Polyline {
  pts: Pt[] = [];
  seg: number[] = [0];
  total = 1;

  set(pts: Pt[]) {
    this.pts = pts;
    this.seg = [0];
    for (let i = 1; i < pts.length; i++) this.seg.push(this.seg[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    this.total = this.seg[this.seg.length - 1] || 1;
    return this;
  }

  /** Length along the line to vertex i. */
  lengthTo(i: number) {
    return this.seg[Math.max(0, Math.min(this.seg.length - 1, i))];
  }

  at(s: number): Pt & { i: number } {
    const { pts, seg } = this;
    if (pts.length < 2) return { x: pts[0]?.x ?? 0, y: pts[0]?.y ?? 0, i: 1 };
    let i = 1;
    while (i < seg.length - 1 && seg[i] < s) i++;
    const s0 = seg[i - 1];
    const s1 = seg[i];
    const k = s1 > s0 ? Math.max(0, Math.min(1, (s - s0) / (s1 - s0))) : 0;
    return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k, i };
  }

  /** Path from the start up to distance s. */
  path(s: number): Path2D {
    const p = new Path2D();
    if (!this.pts.length) return p;
    const h = this.at(s);
    p.moveTo(this.pts[0].x, this.pts[0].y);
    for (let i = 1; i < h.i; i++) p.lineTo(this.pts[i].x, this.pts[i].y);
    p.lineTo(h.x, h.y);
    return p;
  }
}

/** The house stroke: a soft white glow under a crisp 1px line. */
export function strokeGlow(ctx: CanvasRenderingContext2D, path: Path2D, alpha = 1, width = 1.1) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255,255,255,0.85)';
  ctx.shadowBlur = 10;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2.2;
  ctx.stroke(path);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = width;
  ctx.stroke(path);
  ctx.restore();
}

/** A glowing, gently pulsing head. */
export function drawHead(ctx: CanvasRenderingContext2D, x: number, y: number, alpha: number, t: number, radius = 16) {
  if (alpha <= 0.01) return;
  const pulse = 0.85 + Math.sin(t * 6) * 0.15;
  drawGlow(ctx, x, y, radius, 0.75 * alpha * pulse);
  ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(x, y, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

/** A ring that expands and fades (a "ping"). k runs 0 → 1. */
export function drawPing(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, maxR = 22, alpha = 0.6) {
  if (k <= 0 || k >= 1) return;
  ctx.strokeStyle = `rgba(255,255,255,${(alpha * (1 - k)).toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, 2 + k * maxR, 0, Math.PI * 2);
  ctx.stroke();
}

/** Single-pixel dots along a line. */
export function dotLine(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, gap = 5, alpha = 0.2, size = 1) {
  if (alpha <= 0.01) return;
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.floor(len / gap));
  ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    ctx.fillRect(x0 + (x1 - x0) * k - size / 2, y0 + (y1 - y0) * k - size / 2, size, size);
  }
}

export function dotRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, gap = 5, alpha = 0.2) {
  dotLine(ctx, x, y, x + w, y, gap, alpha);
  dotLine(ctx, x, y + h, x + w, y + h, gap, alpha);
  dotLine(ctx, x, y, x, y + h, gap, alpha);
  dotLine(ctx, x + w, y, x + w, y + h, gap, alpha);
}

/** A four-pointed glint. */
export function drawGlint(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, alpha: number) {
  if (alpha <= 0.01) return;
  drawGlow(ctx, x, y, size * 1.4, 0.5 * alpha);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  const s = size;
  const k = s * 0.14;
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x + k, y - k, x + s, y);
  ctx.quadraticCurveTo(x + k, y + k, x, y + s);
  ctx.quadraticCurveTo(x - k, y + k, x - s, y);
  ctx.quadraticCurveTo(x - k, y - k, x, y - s);
  ctx.fill();
  ctx.restore();
}

interface Pop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  g: number;
}

/** Tiny square particles that pop and drift. */
export class Pops {
  list: Pop[] = [];
  private xs = new Float32Array(320);
  private ys = new Float32Array(320);
  private as = new Float32Array(320);
  private rs = new Float32Array(320);

  burst(x: number, y: number, n: number, o: { dir?: number; spread?: number; speed?: number; gravity?: number; life?: number; jitter?: number } = {}) {
    const dir = o.dir ?? -Math.PI / 2;
    const spread = o.spread ?? Math.PI * 0.8;
    const speed = o.speed ?? 24;
    const jitter = o.jitter ?? 6;
    for (let k = 0; k < n && this.list.length < 320; k++) {
      const a = dir + (Math.random() - 0.5) * spread;
      const sp = speed * (0.4 + Math.random() * 0.9);
      this.list.push({
        x: x + (Math.random() - 0.5) * jitter,
        y: y + (Math.random() - 0.5) * jitter * 0.5,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0,
        max: (o.life ?? 1) * (0.7 + Math.random() * 0.7),
        r: 0.6 + Math.random() * 0.9,
        g: o.gravity ?? 0,
      });
    }
  }

  update(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life += dt;
      p.vy += p.g * dt;
      p.vy *= 1 - dt * 1.4;
      p.vx *= 1 - dt * 1.2;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life > p.max) this.list.splice(i, 1);
    }
  }

  draw(ctx: CanvasRenderingContext2D, fade = 1) {
    const n = Math.min(this.list.length, 320);
    for (let i = 0; i < n; i++) {
      const p = this.list[i];
      const k = p.life / p.max;
      this.xs[i] = p.x;
      this.ys[i] = p.y;
      this.as[i] = (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85) * 0.95 * fade;
      this.rs[i] = p.r;
    }
    drawDots(ctx, n, this.xs, this.ys, this.as, this.rs);
  }

  clear() {
    this.list.length = 0;
  }
}
