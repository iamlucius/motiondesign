/**
 * riskReward — Risk management. A position tool: a small risk box under the
 * entry and a tall reward box above it (1 : 3), both drawn as dot grids. Price
 * enters, then either climbs, lighting the reward box as it goes, or (one
 * cycle in three) touches the stop, where the small box flashes and the loss
 * stays small.
 */
import { clamp, drawGlow, easeInOutSine, rng, type FxInstance } from '../engine';
import { Polyline, Pops, dotLine, drawHead, drawPing, strokeGlow, type Pt } from './common';

export function riskReward(): FxInstance {
  let w = 0;
  let h = 0;
  let bx0 = 0;
  let bx1 = 0;
  let entryY = 0;
  let stopY = 0;
  let targetY = 0;
  const line = new Polyline();
  const pops = new Pops();
  let win = true;
  let cycleN = 0;
  let entryS = 0;
  let enteredAt = -1;
  let doneAt = -1;
  let maxUp = 0; // best price reached (0..1 of the reward box)
  let t = 0;
  let seed = 17;
  const DRAW = 4.4;
  const HOLD = 1.4;
  const FADE = 1.0;
  const CYCLE = DRAW + HOLD + FADE;

  function generate() {
    const r = rng(seed++ * 3301);
    bx0 = w * 0.3;
    bx1 = w * 0.9;
    entryY = h * 0.66;
    stopY = entryY + h * 0.12;
    targetY = entryY - h * 0.36 * 1.0;
    win = cycleN % 3 !== 2;
    cycleN++;
    const pts: Pt[] = [
      { x: w * 0.06, y: entryY - h * 0.1 },
      { x: w * 0.18, y: entryY + h * 0.04 },
      { x: bx0, y: entryY },
    ];
    if (win) {
      const steps = 4;
      for (let i = 1; i <= steps; i++) {
        const k = i / steps;
        const x = bx0 + (bx1 - bx0) * 0.92 * k;
        const y = entryY + (targetY - entryY) * k;
        if (i < steps) {
          pts.push({ x: x - (bx1 - bx0) * 0.08, y: y + (r() * 0.5 + 0.2) * (entryY - targetY) * 0.28 });
          pts.push({ x, y: Math.max(targetY + 4, y - r() * 4) });
        } else pts.push({ x, y: targetY });
      }
    } else {
      pts.push({ x: bx0 + (bx1 - bx0) * 0.18, y: entryY - h * 0.08 });
      pts.push({ x: bx0 + (bx1 - bx0) * 0.34, y: stopY });
      pts.push({ x: bx0 + (bx1 - bx0) * 0.46, y: stopY - h * 0.03 });
    }
    line.set(pts);
    entryS = line.lengthTo(2);
    enteredAt = -1;
    doneAt = -1;
    maxUp = 0;
  }

  const grid = (ctx: CanvasRenderingContext2D, y0: number, y1: number, alphaAt: (y: number) => number) => {
    const top = Math.min(y0, y1);
    const bot = Math.max(y0, y1);
    for (let y = top + 2; y < bot - 1; y += 4) {
      const a = alphaAt(y);
      if (a < 0.02) continue;
      ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
      for (let x = bx0 + 2; x < bx1 - 1; x += 4) ctx.fillRect(x, y, 1, 1);
    }
  };

  return {
    settleTime: DRAW + 0.4,
    fps: 60,
    resize(nw, nh) {
      w = nw;
      h = nh;
      t = 0;
      cycleN = 0;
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
      const p = line.at(s);
      if (enteredAt < 0 && s >= entryS) {
        enteredAt = t;
        pops.burst(bx0, entryY, 5, { dir: 0, spread: Math.PI * 2, speed: 16, life: 0.6 });
      }
      if (enteredAt >= 0) maxUp = Math.max(maxUp, clamp((entryY - p.y) / (entryY - targetY)));
      if (doneAt < 0 && enteredAt >= 0) {
        if (win && p.y <= targetY + 0.5) {
          doneAt = t;
          pops.burst(p.x, targetY, 14, { dir: -Math.PI / 2, speed: 34, life: 1.1 });
        } else if (!win && p.y >= stopY - 0.5) {
          doneAt = t;
          pops.burst(p.x, stopY, 5, { dir: Math.PI / 2, speed: 14, life: 0.7 });
        }
      }
      pops.update(dt);
    },
    draw(ctx) {
      if (!line.pts.length) return;
      const prog = clamp(t / DRAW);
      const s = easeInOutSine(prog) * line.total;
      const fade = t > DRAW + HOLD ? 1 - clamp((t - DRAW - HOLD) / FADE) : 1;
      const since = doneAt < 0 ? -1 : t - doneAt;
      const lit = win && since >= 0 ? Math.max(0, 1 - since / 1.2) : 0;
      const hurt = !win && since >= 0 ? Math.max(0, 1 - since / 1.2) : 0;

      // Reward box: lights up below the best price reached.
      const fillY = entryY - (entryY - targetY) * maxUp;
      grid(ctx, entryY, targetY, (y) => (y >= fillY ? 0.34 + lit * 0.4 : 0.1) * Math.max(0.35, fade));
      // Risk box.
      grid(ctx, entryY, stopY, () => (0.16 + hurt * 0.5) * Math.max(0.35, fade));

      // Lines: target, entry, stop.
      dotLine(ctx, bx0, targetY, bx1, targetY, 4, 0.4 + lit * 0.5);
      dotLine(ctx, bx0, entryY, bx1, entryY, 3, 0.7);
      dotLine(ctx, bx0, stopY, bx1, stopY, 4, 0.35 + hurt * 0.5);
      if (lit > 0) drawGlow(ctx, (bx0 + bx1) / 2, targetY, (bx1 - bx0) * 0.35, 0.3 * lit);
      if (hurt > 0) drawGlow(ctx, (bx0 + bx1) / 2, (entryY + stopY) / 2, (bx1 - bx0) * 0.2, 0.25 * hurt);

      strokeGlow(ctx, line.path(s), fade);
      if (enteredAt >= 0) drawPing(ctx, bx0, entryY, clamp((t - enteredAt) / 0.9), 18, 0.6 * fade);
      const head = line.at(s);
      if (t < DRAW + HOLD) drawHead(ctx, head.x, head.y, fade, t);
      pops.draw(ctx, fade);
    },
  };
}
