/**
 * The FxInstance behind <DitherFigure>: a dithered image rendered as white
 * dots (or ASCII glyphs) that assemble from scattered positions, flicker
 * slightly and push away from the cursor.
 */
import { clamp, drawDots, drawGlow, easeOutCubic, isReducedMotion, type FxInstance } from './engine';
import {
  applyLevels,
  ASCII_RAMP,
  ditherCells,
  rasterize,
  resolveSource,
  type Align,
  type Drawable,
  type Fit,
  type LevelOptions,
  type SourceSpec,
} from './dither';

export type DitherMode = 'dots' | 'ascii';

export interface DitherFxOptions extends SourceSpec, LevelOptions {
  mode?: DitherMode;
  /** Cell size in CSS px (dots default 4, ascii default 9). */
  cell?: number;
  fit?: Fit;
  align?: Align;
  assemble?: boolean;
  assembleDuration?: number;
  /** Seconds to wait before assembling. */
  delay?: number;
  interactive?: boolean;
  /** Fraction of dots that flicker each frame (default 0.02). */
  flicker?: number;
  /** Cursor push radius in px. */
  pushRadius?: number;
  /** Fraction of brightest dots that get a soft glow. */
  glow?: number;
  onReady?: () => void;
}

export function ditherFigureFx(o: DitherFxOptions): FxInstance {
  const mode: DitherMode = o.mode ?? 'dots';
  const cell = o.cell ?? (mode === 'ascii' ? 9 : 4);
  const dur = o.assembleDuration ?? 1.2;
  const flickerRate = o.flicker ?? 0.02;
  const pushR = o.pushRadius ?? 72;
  const interactive = o.interactive ?? true;

  let w = 0;
  let h = 0;
  let dpr = 1;
  let drawable: Drawable | null = null;
  let disposed = false;
  let repaint: () => void = () => {};
  let firstBuild = true;

  let n = 0;
  let hx = new Float32Array(0);
  let hy = new Float32Array(0);
  let px = new Float32Array(0); // current (assembly) position
  let py = new Float32Array(0);
  let sx = new Float32Array(0); // start position
  let sy = new Float32Array(0);
  let delay = new Float32Array(0);
  let ox = new Float32Array(0); // cursor offset
  let oy = new Float32Array(0);
  let vx = new Float32Array(0);
  let vy = new Float32Array(0);
  let base = new Float32Array(0); // base alpha
  let rad = new Float32Array(0);
  let fl = new Float32Array(0); // flicker multiplier
  let glyph: Uint8Array = new Uint8Array(0);
  let glowIdx: number[] = [];
  // draw buffers
  let dx = new Float32Array(0);
  let dy = new Float32Array(0);
  let da = new Float32Array(0);

  let t = 0;
  let assembled = true;
  let assembleT0 = 0;
  let pointerX: number | null = null;
  let pointerY: number | null = null;
  let moving = false;

  // ASCII glyph atlas
  let atlas: HTMLCanvasElement | null = null;
  let atlasCell = 0;

  resolveSource(o).then((d) => {
    if (disposed) return;
    drawable = d;
    build();
    repaint();
    o.onReady?.();
  });

  function build() {
    if (!drawable || w < 4 || h < 4) return;
    const cols = Math.max(1, Math.floor(w / cell));
    const rows = Math.max(1, Math.floor(h / cell));
    const r = rasterize(drawable, cols, rows, o.fit ?? 'contain', o.align ?? 'center');
    const vals = applyLevels(r, o);
    const cells = ditherCells(vals, cols, rows, mode);
    n = cells.count;
    hx = new Float32Array(n);
    hy = new Float32Array(n);
    px = new Float32Array(n);
    py = new Float32Array(n);
    sx = new Float32Array(n);
    sy = new Float32Array(n);
    delay = new Float32Array(n);
    ox = new Float32Array(n);
    oy = new Float32Array(n);
    vx = new Float32Array(n);
    vy = new Float32Array(n);
    base = new Float32Array(n);
    rad = new Float32Array(n);
    fl = new Float32Array(n).fill(1);
    glyph = cells.glyph;
    dx = new Float32Array(n);
    dy = new Float32Array(n);
    da = new Float32Array(n);

    const offX = (w - cols * cell) / 2 + cell / 2;
    const offY =
      (o.align ?? 'center') === 'bottom' ? h - rows * cell + cell / 2 : (o.align ?? 'center') === 'top' ? cell / 2 : (h - rows * cell) / 2 + cell / 2;

    const shouldAssemble = firstBuild && (o.assemble ?? true) && !isReducedMotion();
    const diag = Math.hypot(w, h);
    const glowShare = o.glow ?? 0.012;
    glowIdx = [];
    for (let i = 0; i < n; i++) {
      const x = offX + cells.gx[i] * cell;
      const y = offY + cells.gy[i] * cell;
      hx[i] = x;
      hy[i] = y;
      const v = cells.v[i];
      base[i] = 0.3 + 0.7 * v;
      rad[i] = Math.max(0.55, cell * (0.17 + 0.13 * v));
      if (v > 0.82 && Math.random() < glowShare * 3) glowIdx.push(i);
      if (shouldAssemble) {
        // Scatter: a mix of wide random positions and radial bursts around home.
        if (Math.random() < 0.55) {
          sx[i] = (Math.random() * 1.3 - 0.15) * w;
          sy[i] = (Math.random() * 1.3 - 0.15) * h;
        } else {
          const a = Math.random() * Math.PI * 2;
          const d = (0.15 + Math.random() * 0.5) * diag;
          sx[i] = x + Math.cos(a) * d;
          sy[i] = y + Math.sin(a) * d;
        }
        delay[i] = Math.random() * 0.28 + (1 - y / h) * 0.08;
        px[i] = sx[i];
        py[i] = sy[i];
      } else {
        px[i] = x;
        py[i] = y;
      }
    }
    if (shouldAssemble) {
      assembled = false;
      assembleT0 = t + (o.delay ?? 0);
    } else {
      assembled = true;
    }
    firstBuild = false;
    if (mode === 'ascii') buildAtlas();
  }

  function buildAtlas() {
    const size = Math.ceil(cell * dpr);
    if (atlas && atlasCell === size) return;
    atlasCell = size;
    atlas = document.createElement('canvas');
    atlas.width = size * ASCII_RAMP.length;
    atlas.height = size;
    const g = atlas.getContext('2d')!;
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${Math.round(size * 1.18)}px "JetBrains Mono", ui-monospace, monospace`;
    for (let k = 1; k < ASCII_RAMP.length; k++) g.fillText(ASCII_RAMP[k], k * size + size / 2, size / 2 + size * 0.04);
  }

  return {
    settleTime: 0,
    fps: 60,
    idleFps: 30,
    bindRepaint(fn) {
      repaint = fn;
    },
    resize(nw, nh, ndpr) {
      const changed = nw !== w || nh !== h || ndpr !== dpr;
      w = nw;
      h = nh;
      dpr = ndpr;
      if (changed && drawable) build();
    },
    pointer(x, y) {
      if (!interactive) return;
      pointerX = x;
      pointerY = y;
      if (x !== null) moving = true;
    },
    busy() {
      return !assembled || moving;
    },
    update(dt) {
      t += dt;
      if (!n) return;
      if (!assembled) {
        const el = t - assembleT0;
        let done = true;
        for (let i = 0; i < n; i++) {
          let k = (el - delay[i]) / dur;
          if (k < 1) done = false;
          k = clamp(k);
          const e = easeOutCubic(k);
          px[i] = sx[i] + (hx[i] - sx[i]) * e;
          py[i] = sy[i] + (hy[i] - sy[i]) * e;
        }
        if (done) assembled = true;
      }

      if (interactive && moving) {
        const R = pushR;
        const R2 = R * R;
        const strength = 2200;
        const k = 46;
        const c = 9;
        let any = false;
        const cx = pointerX;
        const cy = pointerY;
        for (let i = 0; i < n; i++) {
          let fx = 0;
          let fy = 0;
          if (cx !== null && cy !== null) {
            const ddx = px[i] - cx;
            const ddy = py[i] - cy;
            const d2 = ddx * ddx + ddy * ddy;
            if (d2 < R2) {
              const d = Math.sqrt(d2) + 0.001;
              let f = 1 - d / R;
              f = f * f * strength;
              fx = (ddx / d) * f;
              fy = (ddy / d) * f;
            }
          }
          if (fx === 0 && fy === 0 && ox[i] === 0 && oy[i] === 0 && vx[i] === 0 && vy[i] === 0) continue;
          vx[i] += (fx - k * ox[i] - c * vx[i]) * dt;
          vy[i] += (fy - k * oy[i] - c * vy[i]) * dt;
          ox[i] += vx[i] * dt;
          oy[i] += vy[i] * dt;
          if (Math.abs(ox[i]) < 0.02 && Math.abs(oy[i]) < 0.02 && Math.abs(vx[i]) < 0.05 && Math.abs(vy[i]) < 0.05) {
            if (fx === 0 && fy === 0) {
              ox[i] = oy[i] = vx[i] = vy[i] = 0;
              continue;
            }
          }
          any = true;
        }
        if (!any && pointerX === null) moving = false;
      }

      if (!isReducedMotion() && flickerRate > 0) {
        const count = Math.max(1, Math.round(n * flickerRate * Math.min(2, dt * 60)));
        for (let j = 0; j < count; j++) {
          const i = (Math.random() * n) | 0;
          fl[i] = 0.12 + Math.random() * 0.55;
        }
        const rec = Math.min(1, dt * 6);
        for (let i = 0; i < n; i++) if (fl[i] < 1) fl[i] = Math.min(1, fl[i] + (1 - fl[i]) * rec + 0.002);
      }
    },
    draw(ctx) {
      if (!n) return;
      const el = t - assembleT0;
      for (let i = 0; i < n; i++) {
        dx[i] = px[i] + ox[i];
        dy[i] = py[i] + oy[i];
        let a = base[i] * fl[i];
        if (!assembled) a *= clamp(((el - delay[i]) / dur) * 1.8 + 0.08);
        da[i] = a;
      }
      if (mode === 'dots') {
        drawDots(ctx, n, dx, dy, da, rad);
      } else if (atlas) {
        // Bucket glyphs by alpha, draw from the atlas.
        const B = 8;
        for (let b = 0; b < B; b++) {
          ctx.globalAlpha = (b + 0.5) / B;
          const lo = b / B;
          const hi = (b + 1) / B;
          for (let i = 0; i < n; i++) {
            const a = da[i];
            if (a < lo || (a >= hi && b < B - 1) || a < 0.03) continue;
            ctx.drawImage(atlas, glyph[i] * atlasCell, 0, atlasCell, atlasCell, dx[i] - cell / 2, dy[i] - cell / 2, cell, cell);
          }
        }
        ctx.globalAlpha = 1;
      }
      // Soft glow on a handful of the brightest dots.
      if (glowIdx.length) {
        const gr = Math.max(5, cell * 1.8);
        for (const i of glowIdx) drawGlow(ctx, dx[i], dy[i], gr, 0.16 * da[i]);
      }
    },
    dispose() {
      disposed = true;
    },
  };
}
