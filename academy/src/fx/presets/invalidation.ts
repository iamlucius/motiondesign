/**
 * invalidation — Invalidation points. A bright dotted level marks where the
 * idea is wrong. In one cycle price tests it, the level holds (a soft ping)
 * and the idea plays out. In the next, price closes through: the level
 * shatters into falling dots and an X marks the break.
 */
import { clamp, drawGlow, easeInOutSine, type FxInstance } from '../engine';
import { Polyline, Pops, dotLine, drawHead, drawPing, strokeGlow, type Pt } from './common';

export function invalidation(): FxInstance {
  let w = 0;
  let h = 0;
  let levelY = 0;
  const line = new Polyline();
  const pops = new Pops();
  let n = 0;
  let lx = new Float32Array(0);
  let ox = new Float32Array(0);
  let oy = new Float32Array(0);
  let vx = new Float32Array(0);
  let vy = new Float32Array(0);
  let breaks = false;
  let eventS = 0;
  let eventAt = -1;
  let eventPt: Pt = { x: 0, y: 0 };
  let t = 0;
  const DRAW = 4.2;
  const HOLD = 1.4;
  const FADE = 1.0;
  const CYCLE = DRAW + HOLD + FADE;

  function generate() {
    levelY = h * 0.27;
    const X = (v: number) => w * v;
    const Y = (v: number) => h * v;
    let pts: Pt[];
    if (!breaks) {
      pts = [
        { x: X(0.05), y: Y(0.62) },
        { x: X(0.2), y: Y(0.42) },
        { x: X(0.3), y: Y(0.56) },
        { x: X(0.46), y: levelY + 5 }, // tests the level and holds
        { x: X(0.58), y: Y(0.58) },
        { x: X(0.68), y: Y(0.5) },
        { x: X(0.94), y: Y(0.84) },
      ];
      eventS = 0;
      line.set(pts);
      eventS = line.lengthTo(3);
      eventPt = pts[3];
    } else {
      pts = [
        { x: X(0.05), y: Y(0.62) },
        { x: X(0.2), y: Y(0.42) },
        { x: X(0.3), y: Y(0.56) },
        { x: X(0.44), y: levelY + 7 },
        { x: X(0.52), y: Y(0.42) },
        { x: X(0.7), y: levelY - h * 0.17 }, // closes through
        { x: X(0.94), y: Y(0.06) },
      ];
      line.set(pts);
      const P = pts[4];
      const Q = pts[5];
      const k = (levelY - P.y) / (Q.y - P.y);
      eventS = line.lengthTo(4) + k * (line.lengthTo(5) - line.lengthTo(4));
      eventPt = { x: P.x + (Q.x - P.x) * k, y: levelY };
    }
    // The level, as individual dots so it can break apart.
    const gap = 4;
    const x0 = w * 0.05;
    const x1 = w * 0.95;
    n = Math.max(2, Math.floor((x1 - x0) / gap));
    lx = new Float32Array(n);
    ox = new Float32Array(n);
    oy = new Float32Array(n);
    vx = new Float32Array(n);
    vy = new Float32Array(n);
    for (let i = 0; i < n; i++) lx[i] = x0 + i * gap;
    eventAt = -1;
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
        breaks = !breaks;
        pops.clear();
        generate();
      }
      const s = easeInOutSine(clamp(t / DRAW)) * line.total;
      if (eventAt < 0 && s >= eventS) {
        eventAt = t;
        if (breaks) {
          for (let i = 0; i < n; i++) {
            const d = (lx[i] - eventPt.x) / w;
            const near = Math.exp(-Math.abs(d) * 4);
            vx[i] = Math.sign(d || 1) * (10 + Math.random() * 50) * near + (Math.random() - 0.5) * 12;
            vy[i] = -(Math.random() * 40) * near + Math.random() * 18;
          }
          pops.burst(eventPt.x, eventPt.y, 12, { dir: -Math.PI / 2, spread: Math.PI * 1.4, speed: 36, life: 1 });
        } else {
          pops.burst(eventPt.x, eventPt.y, 5, { dir: Math.PI / 2, speed: 18, life: 0.7 });
        }
      }
      if (eventAt >= 0 && breaks) {
        for (let i = 0; i < n; i++) {
          vy[i] += 70 * dt;
          vx[i] *= 1 - dt * 0.8;
          ox[i] += vx[i] * dt;
          oy[i] += vy[i] * dt;
        }
      }
      pops.update(dt);
    },
    draw(ctx) {
      if (!line.pts.length) return;
      const prog = clamp(t / DRAW);
      const s = easeInOutSine(prog) * line.total;
      const fade = t > DRAW + HOLD ? 1 - clamp((t - DRAW - HOLD) / FADE) : 1;
      const since = eventAt < 0 ? -1 : t - eventAt;

      // Entry reference.
      dotLine(ctx, w * 0.05, h * 0.5, w * 0.95, h * 0.5, 7, 0.08);

      // The invalidation level.
      const appear = clamp(t / 0.5);
      const levelA = breaks && since >= 0 ? Math.max(0, 1 - since / 1.6) : 1;
      const held = !breaks && since >= 0 ? Math.max(0, 1 - since / 1.4) : 0;
      ctx.fillStyle = `rgba(255,255,255,${((0.5 + held * 0.4) * levelA * appear).toFixed(3)})`;
      for (let i = 0; i < n; i++) ctx.fillRect(lx[i] + ox[i] - 0.65, levelY + oy[i] - 0.65, 1.3, 1.3);
      if (held > 0) {
        drawPing(ctx, eventPt.x, levelY, clamp(since / 1), 24, 0.6);
        drawGlow(ctx, eventPt.x, levelY, 22, 0.4 * held);
      }

      strokeGlow(ctx, line.path(s), fade);

      // The X where the idea died.
      if (breaks && since >= 0) {
        const k = clamp(since / 0.35);
        const r = 6;
        drawGlow(ctx, eventPt.x, eventPt.y, 20, Math.max(0.25, 1 - since / 1.2) * 0.7 * fade);
        ctx.strokeStyle = `rgba(255,255,255,${(0.95 * fade).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(eventPt.x - r * k, eventPt.y - r * k);
        ctx.lineTo(eventPt.x + r * k, eventPt.y + r * k);
        ctx.moveTo(eventPt.x + r * k, eventPt.y - r * k);
        ctx.lineTo(eventPt.x - r * k, eventPt.y + r * k);
        ctx.stroke();
      }

      const head = line.at(s);
      if (t < DRAW + HOLD) drawHead(ctx, head.x, head.y, fade, t);
      pops.draw(ctx, fade);
    },
  };
}
