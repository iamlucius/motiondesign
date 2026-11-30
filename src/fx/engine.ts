/**
 * LUCIUS — shared canvas engine.
 *
 * One requestAnimationFrame loop drives every particle canvas in the app.
 * Each registered surface:
 *   - is capped at its own fps (max 60),
 *   - is paused while off-screen (IntersectionObserver) or while the tab is hidden,
 *   - receives dt in seconds, scaled by a smoothed per-surface speed factor.
 *
 * Presets implement `FxInstance` (update/draw split so reduced-motion can
 * pre-simulate a settled frame and draw it once).
 */

export interface FxInstance {
  /** Called on mount and on every size change (CSS px + devicePixelRatio). */
  resize(w: number, h: number, dpr: number): void;
  /** Advance the simulation. dt in seconds (already speed-scaled). */
  update(dt: number): void;
  /** Draw the current state. Context is already scaled to CSS px. */
  draw(ctx: CanvasRenderingContext2D): void;
  /** Pointer position in CSS px relative to the canvas, or null when it leaves. */
  pointer?(x: number | null, y: number | null): void;
  /** Optional: seconds of simulation to pre-roll for a still (reduced-motion) frame. */
  settleTime?: number;
  /** Optional: preferred fps (<= 60). */
  fps?: number;
  /** Optional: return true while the surface needs full-rate frames (else may drop to idleFps). */
  busy?(): boolean;
  idleFps?: number;
  /** Engine hands the instance a function to request a repaint (e.g. after an async load). */
  bindRepaint?(repaint: () => void): void;
  dispose?(): void;
}

export type FxFactory = () => FxInstance;

interface Surface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  inst: FxInstance;
  visible: boolean;
  paused: boolean;
  last: number;
  speed: number;
  targetSpeed: number;
  w: number;
  h: number;
  dpr: number;
  ready: boolean;
}

/* ----------------------------------------------------------------------------
 * Motion preference (system / reduced / full), shared with React + Framer.
 * ------------------------------------------------------------------------- */
type MotionPref = 'system' | 'reduce' | 'full';
let motionPref: MotionPref = 'system';
const mq = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const motionListeners = new Set<() => void>();

export function isReducedMotion(): boolean {
  if (motionPref === 'reduce') return true;
  if (motionPref === 'full') return false;
  return !!mq?.matches;
}

export function setMotionPref(p: MotionPref) {
  if (p === motionPref) return;
  motionPref = p;
  document.documentElement.dataset.motion = p;
  document.documentElement.dataset.reducedMotion = String(isReducedMotion());
  motionListeners.forEach((l) => l());
}

export function onMotionChange(cb: () => void) {
  motionListeners.add(cb);
  return () => motionListeners.delete(cb);
}

mq?.addEventListener?.('change', () => {
  document.documentElement.dataset.reducedMotion = String(isReducedMotion());
  motionListeners.forEach((l) => l());
});

/* ----------------------------------------------------------------------------
 * The ticker.
 * ------------------------------------------------------------------------- */
const surfaces = new Set<Surface>();
let rafId = 0;
let tabHidden = typeof document !== 'undefined' ? document.hidden : false;

function wantsLoop() {
  if (tabHidden || isReducedMotion()) return false;
  for (const s of surfaces) if (s.visible && !s.paused && s.ready) return true;
  return false;
}

function ensureLoop() {
  if (!rafId && wantsLoop()) {
    rafId = requestAnimationFrame(tick);
  }
}

function tick(now: number) {
  rafId = 0;
  if (tabHidden || isReducedMotion()) return;
  for (const s of surfaces) {
    if (!s.visible || s.paused || !s.ready) {
      s.last = now;
      continue;
    }
    const busy = s.inst.busy ? s.inst.busy() : true;
    const fps = Math.min(60, busy ? s.inst.fps ?? 60 : s.inst.idleFps ?? s.inst.fps ?? 60);
    const interval = 1000 / fps;
    const elapsed = now - s.last;
    if (elapsed < interval - 1.5) continue;
    s.last = now;
    // Smooth speed changes (hover accelerates gently).
    s.speed += (s.targetSpeed - s.speed) * Math.min(1, elapsed / 350);
    const dt = Math.min(0.05, elapsed / 1000) * s.speed;
    s.inst.update(dt);
    paint(s);
  }
  ensureLoop();
}

function paint(s: Surface) {
  const { ctx, dpr, w, h } = s;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  s.inst.draw(ctx);
}

/** Draw a single settled frame (used for reduced motion / paused states). */
function paintStill(s: Surface) {
  const settle = s.inst.settleTime ?? 2;
  const steps = Math.ceil(settle * 30);
  for (let i = 0; i < steps; i++) s.inst.update(1 / 30);
  paint(s);
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    tabHidden = document.hidden;
    if (!tabHidden) {
      const now = performance.now();
      surfaces.forEach((s) => (s.last = now));
      ensureLoop();
    }
  });
  onMotionChange(() => {
    if (isReducedMotion()) surfaces.forEach((s) => s.ready && paintStill(s));
    else {
      const now = performance.now();
      surfaces.forEach((s) => (s.last = now));
      ensureLoop();
    }
  });
}

export interface SurfaceHandle {
  setSpeed(v: number): void;
  setPaused(p: boolean): void;
  dispose(): void;
}

/**
 * Attach an FxInstance to a canvas. Handles DPR sizing, visibility and pointer.
 */
export function attachSurface(
  canvas: HTMLCanvasElement,
  inst: FxInstance,
  opts: { pointerTarget?: 'canvas' | 'window'; speed?: number; paused?: boolean } = {},
): SurfaceHandle {
  const ctx = canvas.getContext('2d', { alpha: true })!;
  const s: Surface = {
    canvas,
    ctx,
    inst,
    visible: false,
    paused: !!opts.paused,
    last: performance.now(),
    speed: opts.speed ?? 1,
    targetSpeed: opts.speed ?? 1,
    w: 0,
    h: 0,
    dpr: 1,
    ready: false,
  };
  surfaces.add(s);

  const doResize = () => {
    // Layout size (ignores CSS transforms, e.g. mid shared-layout animation).
    const w = Math.max(1, Math.round(canvas.clientWidth));
    const h = Math.max(1, Math.round(canvas.clientHeight));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === s.w && h === s.h && dpr === s.dpr && s.ready) return;
    s.w = w;
    s.h = h;
    s.dpr = dpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    inst.resize(w, h, dpr);
    s.ready = true;
    if (isReducedMotion() || s.paused) paintStill(s);
    else paint(s);
    ensureLoop();
  };

  inst.bindRepaint?.(() => {
    if (!s.ready || !surfaces.has(s)) return;
    if (isReducedMotion() || s.paused || !s.visible) paintStill(s);
    else paint(s);
    ensureLoop();
  });

  const ro = new ResizeObserver(() => doResize());
  ro.observe(canvas);

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) s.visible = e.isIntersecting;
      s.last = performance.now();
      ensureLoop();
    },
    { rootMargin: '40px' },
  );
  io.observe(canvas);

  // Pointer — window-level so figures sitting behind text still react.
  let rect: DOMRect | null = null;
  const refreshRect = () => (rect = canvas.getBoundingClientRect());
  const onMove = (e: PointerEvent) => {
    if (!inst.pointer || isReducedMotion()) return;
    if (!rect) refreshRect();
    const r = rect!;
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const pad = 80;
    if (x < -pad || y < -pad || x > r.width + pad || y > r.height + pad) inst.pointer(null, null);
    else inst.pointer(x, y);
  };
  const onLeave = () => inst.pointer?.(null, null);
  const invalidate = () => (rect = null);
  const target: EventTarget = opts.pointerTarget === 'canvas' ? canvas : window;
  if (inst.pointer) {
    target.addEventListener('pointermove', onMove as EventListener, { passive: true });
    if (opts.pointerTarget === 'canvas') canvas.addEventListener('pointerleave', onLeave);
    else document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', invalidate, { passive: true, capture: true });
    window.addEventListener('resize', invalidate, { passive: true });
  }
  const ro2 = new ResizeObserver(invalidate);
  ro2.observe(canvas);

  return {
    setSpeed(v: number) {
      s.targetSpeed = v;
    },
    setPaused(p: boolean) {
      if (s.paused === p) return;
      s.paused = p;
      s.last = performance.now();
      ensureLoop();
    },
    dispose() {
      surfaces.delete(s);
      ro.disconnect();
      ro2.disconnect();
      io.disconnect();
      if (inst.pointer) {
        target.removeEventListener('pointermove', onMove as EventListener);
        canvas.removeEventListener('pointerleave', onLeave);
        document.documentElement.removeEventListener('pointerleave', onLeave);
        window.removeEventListener('scroll', invalidate, { capture: true } as EventListenerOptions);
        window.removeEventListener('resize', invalidate);
      }
      inst.dispose?.();
    },
  };
}

/* ----------------------------------------------------------------------------
 * Small shared helpers for presets.
 * ------------------------------------------------------------------------- */

/** Deterministic PRNG (mulberry32). */
export function rng(seed = Math.random() * 1e9) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** A cached soft white glow sprite (radial gradient) for drawImage. */
const glowCache = new Map<number, HTMLCanvasElement>();
export function glowSprite(radius: number): HTMLCanvasElement {
  const key = Math.round(radius);
  let c = glowCache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  const size = key * 2;
  c.width = c.height = size * 2; // 2x for crispness
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(size, size, 0, size, size, size);
  grd.addColorStop(0, 'rgba(255,255,255,0.9)');
  grd.addColorStop(0.18, 'rgba(255,255,255,0.45)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.12)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size * 2, size * 2);
  glowCache.set(key, c);
  return c;
}

export function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, alpha = 1) {
  const s = glowSprite(radius);
  ctx.globalAlpha = alpha;
  ctx.drawImage(s, x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
}

/**
 * Batch-draw square dots grouped into alpha buckets (one fill per bucket).
 * xs/ys/as/rs are parallel arrays; n = count.
 */
const BUCKETS = 10;
const bucketPaths: Path2D[] = [];
export function drawDots(
  ctx: CanvasRenderingContext2D,
  n: number,
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  as: ArrayLike<number>,
  rs: ArrayLike<number> | number,
  color = '255,255,255',
) {
  for (let b = 0; b < BUCKETS; b++) bucketPaths[b] = new Path2D();
  const fixedR = typeof rs === 'number' ? rs : -1;
  for (let i = 0; i < n; i++) {
    const a = as[i];
    if (a <= 0.02) continue;
    const b = Math.min(BUCKETS - 1, (a * BUCKETS) | 0);
    const r = fixedR > 0 ? fixedR : (rs as ArrayLike<number>)[i];
    const d = r * 2;
    bucketPaths[b].rect(xs[i] - r, ys[i] - r, d, d);
  }
  for (let b = 0; b < BUCKETS; b++) {
    ctx.fillStyle = `rgba(${color},${((b + 0.5) / BUCKETS).toFixed(3)})`;
    ctx.fill(bucketPaths[b]);
  }
}

/** Same as drawDots but round dots (slightly more expensive). */
export function drawRoundDots(
  ctx: CanvasRenderingContext2D,
  n: number,
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  as: ArrayLike<number>,
  rs: ArrayLike<number>,
) {
  for (let b = 0; b < BUCKETS; b++) bucketPaths[b] = new Path2D();
  for (let i = 0; i < n; i++) {
    const a = as[i];
    if (a <= 0.02) continue;
    const b = Math.min(BUCKETS - 1, (a * BUCKETS) | 0);
    const r = rs[i];
    const p = bucketPaths[b];
    p.moveTo(xs[i] + r, ys[i]);
    p.arc(xs[i], ys[i], r, 0, Math.PI * 2);
  }
  for (let b = 0; b < BUCKETS; b++) {
    ctx.fillStyle = `rgba(255,255,255,${((b + 0.5) / BUCKETS).toFixed(3)})`;
    ctx.fill(bucketPaths[b]);
  }
}
