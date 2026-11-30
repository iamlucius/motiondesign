/**
 * Ordered (Bayer 4×4) dithering pipeline for <DitherFigure>.
 *
 *   source (photo | SVG column | SDF bust)
 *     → raster at grid resolution (one sample per cell)
 *     → levels (auto-stretch, gamma, contrast, edge fade)
 *     → Bayer threshold → on-cells with brightness
 */

import { columnSvg, type ColumnOptions } from './column';
import { renderBust } from './bust';

/** Bayer 4×4 matrix, normalised to (0,1). */
export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const bayer = (x: number, y: number) => BAYER4[(y & 3) * 4 + (x & 3)];

export const ASCII_RAMP = ' .:-=+*#%@';

export type Fallback = 'column' | 'bust' | 'none';

export interface SourceSpec {
  /** One or more URLs; the first that loads wins. Bare names (no extension) are probed as .png/.webp/.jpg/.jpeg. */
  src?: string | string[];
  fallback?: Fallback;
  column?: ColumnOptions;
  /** Bust angle in radians (procedural bust fallback). */
  bustAngle?: number;
  /** Optional crop of the source image, normalised [x, y, width, height] (0..1). */
  crop?: [number, number, number, number];
}

export interface Raster {
  cols: number;
  rows: number;
  lum: Float32Array;
  alpha: Float32Array;
  /** True when the source had real transparency (cut-out PNG / procedural). */
  hasAlpha: boolean;
}

export type Fit = 'contain' | 'cover';
export type Align = 'center' | 'bottom' | 'top';

/* ----------------------------------------------------------------------------
 * Loading
 * ------------------------------------------------------------------------- */
const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadImage(url: string): Promise<HTMLImageElement | null> {
  let p = imageCache.get(url);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
      img.onerror = () => resolve(null);
      img.src = url;
    });
    imageCache.set(url, p);
  }
  return p;
}

function expand(src: string | string[] | undefined): string[] {
  if (!src) return [];
  const list = Array.isArray(src) ? src : [src];
  const out: string[] = [];
  for (const s of list) {
    if (/\.[a-z0-9]{2,5}$/i.test(s) || s.startsWith('data:') || s.startsWith('blob:')) out.push(s);
    else for (const ext of ['png', 'webp', 'jpg', 'jpeg']) out.push(`${s}.${ext}`);
  }
  return out;
}

export async function loadFirstImage(src: string | string[] | undefined): Promise<HTMLImageElement | null> {
  for (const url of expand(src)) {
    const img = await loadImage(url);
    if (img) return img;
  }
  return null;
}

const columnCache = new Map<string, Promise<HTMLImageElement | null>>();
export function columnImage(opts: ColumnOptions = {}): Promise<HTMLImageElement | null> {
  const key = JSON.stringify(opts);
  let p = columnCache.get(key);
  if (!p) {
    const { svg } = columnSvg(opts);
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    p = loadImage(url);
    columnCache.set(key, p);
  }
  return p;
}

export type Drawable =
  | { kind: 'image'; img: HTMLImageElement | HTMLCanvasElement; w: number; h: number; procedural: boolean; crop?: { sx: number; sy: number; sw: number; sh: number } }
  | { kind: 'bust'; angle: number };

/** Resolve a SourceSpec to something we can rasterize at any grid size. */
export async function resolveSource(spec: SourceSpec): Promise<Drawable | null> {
  const img = await loadFirstImage(spec.src);
  if (img) {
    if (spec.crop) {
      const [cx, cy, cw, ch] = spec.crop;
      const crop = { sx: cx * img.naturalWidth, sy: cy * img.naturalHeight, sw: cw * img.naturalWidth, sh: ch * img.naturalHeight };
      return { kind: 'image', img, w: crop.sw, h: crop.sh, procedural: false, crop };
    }
    return { kind: 'image', img, w: img.naturalWidth, h: img.naturalHeight, procedural: false };
  }
  const fb = spec.fallback ?? 'column';
  if (fb === 'bust') return { kind: 'bust', angle: spec.bustAngle ?? 0.42 };
  if (fb === 'column') {
    const c = await columnImage(spec.column);
    if (c) return { kind: 'image', img: c, w: c.naturalWidth || 200, h: c.naturalHeight || 766, procedural: true };
  }
  return null;
}

/* ----------------------------------------------------------------------------
 * Rasterize
 * ------------------------------------------------------------------------- */
let scratch: HTMLCanvasElement | null = null;

export function rasterize(d: Drawable, cols: number, rows: number, fit: Fit = 'contain', align: Align = 'center'): Raster {
  if (d.kind === 'bust') {
    const { lum, alpha } = renderBust(cols, rows, d.angle);
    return { cols, rows, lum, alpha, hasAlpha: true };
  }
  if (!scratch) scratch = document.createElement('canvas');
  scratch.width = cols;
  scratch.height = rows;
  const g = scratch.getContext('2d', { willReadFrequently: true })!;
  g.clearRect(0, 0, cols, rows);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  const s = fit === 'contain' ? Math.min(cols / d.w, rows / d.h) : Math.max(cols / d.w, rows / d.h);
  const dw = d.w * s;
  const dh = d.h * s;
  const dx = (cols - dw) / 2;
  const dy = align === 'bottom' ? rows - dh : align === 'top' ? 0 : (rows - dh) / 2;
  if (d.crop) g.drawImage(d.img, d.crop.sx, d.crop.sy, d.crop.sw, d.crop.sh, dx, dy, dw, dh);
  else g.drawImage(d.img, dx, dy, dw, dh);
  const data = g.getImageData(0, 0, cols, rows).data;
  const n = cols * rows;
  const lum = new Float32Array(n);
  const alpha = new Float32Array(n);
  let transparent = 0;
  let covered = 0;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const a = data[p + 3] / 255;
    alpha[i] = a;
    if (a > 0.02) {
      covered++;
      // Canvas returns premultiplied-then-unpremultiplied values; luma (Rec. 709)
      lum[i] = (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) / 255;
      if (a < 0.98) transparent++;
    }
  }
  // Treat as cut-out if the drawn area contains meaningful transparency.
  const hasAlpha = d.procedural || transparent > covered * 0.02;
  return { cols, rows, lum, alpha, hasAlpha };
}

/* ----------------------------------------------------------------------------
 * Levels
 * ------------------------------------------------------------------------- */
export interface LevelOptions {
  contrast?: number; // 1 = neutral
  gamma?: number; // 1 = neutral (<1 brightens)
  invert?: boolean;
  autoLevels?: boolean;
  /** Soft fade at the raster edges, to hide rectangular photo bounds (0..0.5). */
  edgeFade?: number;
  /** Values below this become 0 (kills background noise). */
  floor?: number;
}

export function applyLevels(r: Raster, o: LevelOptions = {}): Float32Array {
  const { cols, rows, lum, alpha } = r;
  const n = cols * rows;
  const out = new Float32Array(n);
  const contrast = o.contrast ?? 1.15;
  const gamma = o.gamma ?? 1;
  const floor = o.floor ?? 0.06;
  let lo = 0;
  let hi = 1;
  if (o.autoLevels ?? true) {
    const hist = new Uint32Array(256);
    let count = 0;
    for (let i = 0; i < n; i++) {
      if (alpha[i] > 0.5) {
        hist[Math.min(255, (lum[i] * 255) | 0)]++;
        count++;
      }
    }
    if (count > 16) {
      const pLo = count * 0.02;
      const pHi = count * 0.985;
      let acc = 0;
      for (let b = 0; b < 256; b++) {
        acc += hist[b];
        if (acc >= pLo) {
          lo = b / 255;
          break;
        }
      }
      acc = 0;
      for (let b = 0; b < 256; b++) {
        acc += hist[b];
        if (acc >= pHi) {
          hi = b / 255;
          break;
        }
      }
      if (hi - lo < 0.1) {
        lo = 0;
        hi = 1;
      }
    }
  }
  const fade = r.hasAlpha ? o.edgeFade ?? 0 : o.edgeFade ?? 0.12;
  for (let y = 0; y < rows; y++) {
    const fy = fade > 0 ? Math.min(1, Math.min(y + 0.5, rows - y - 0.5) / (rows * fade)) : 1;
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      const a = alpha[i];
      if (a <= 0.02) continue;
      let v = (lum[i] - lo) / (hi - lo);
      v = v < 0 ? 0 : v > 1 ? 1 : v;
      if (o.invert) v = 1 - v;
      if (gamma !== 1) v = Math.pow(v, gamma);
      v = (v - 0.5) * contrast + 0.5;
      const fx = fade > 0 ? Math.min(1, Math.min(x + 0.5, cols - x - 0.5) / (cols * fade)) : 1;
      v *= a * smooth(fx) * smooth(fy);
      if (v < floor) v = 0;
      out[i] = v < 0 ? 0 : v > 1 ? 1 : v;
    }
  }
  return out;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/* ----------------------------------------------------------------------------
 * Dither → cells
 * ------------------------------------------------------------------------- */
export interface Cells {
  count: number;
  /** grid x, y and brightness for each lit cell */
  gx: Uint16Array;
  gy: Uint16Array;
  v: Float32Array;
  /** ASCII glyph index into ASCII_RAMP (ascii mode) */
  glyph: Uint8Array;
}

export function ditherCells(values: Float32Array, cols: number, rows: number, mode: 'dots' | 'ascii'): Cells {
  const n = cols * rows;
  const gx = new Uint16Array(n);
  const gy = new Uint16Array(n);
  const v = new Float32Array(n);
  const glyph = new Uint8Array(n);
  let c = 0;
  const ramp = ASCII_RAMP.length;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const b = values[y * cols + x];
      if (b <= 0) continue;
      const t = bayer(x, y);
      if (mode === 'dots') {
        if (b <= t) continue;
        gx[c] = x;
        gy[c] = y;
        v[c] = b;
        c++;
      } else {
        // Ordered dither across the glyph ramp.
        const idx = Math.max(0, Math.min(ramp - 1, Math.floor(b * (ramp - 1) + (t - 0.5))));
        if (idx === 0) continue;
        gx[c] = x;
        gy[c] = y;
        v[c] = b;
        glyph[c] = idx;
        c++;
      }
    }
  }
  return { count: c, gx: gx.slice(0, c), gy: gy.slice(0, c), v: v.slice(0, c), glyph: glyph.slice(0, c) };
}

/* ----------------------------------------------------------------------------
 * Static helper: dither any image straight onto a canvas (used for the
 * gallery's dither-on-hover).
 * ------------------------------------------------------------------------- */
export function ditherImageToCanvas(img: HTMLImageElement, canvas: HTMLCanvasElement, cell = 3) {
  const w = Math.max(1, Math.round(canvas.clientWidth));
  const h = Math.max(1, Math.round(canvas.clientHeight));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0A0A0A';
  ctx.fillRect(0, 0, w, h);
  const cols = Math.max(1, Math.floor(w / cell));
  const rows = Math.max(1, Math.floor(h / cell));
  const r = rasterize({ kind: 'image', img, w: img.naturalWidth, h: img.naturalHeight, procedural: false }, cols, rows, 'cover');
  const vals = applyLevels({ ...r, hasAlpha: true }, { contrast: 1.2, floor: 0.02, edgeFade: 0 });
  const cells = ditherCells(vals, cols, rows, 'dots');
  ctx.fillStyle = '#EDEDED';
  const rad = Math.max(0.6, cell * 0.32);
  const ox = (w - cols * cell) / 2 + cell / 2;
  const oy = (h - rows * cell) / 2 + cell / 2;
  ctx.beginPath();
  for (let i = 0; i < cells.count; i++) {
    ctx.rect(ox + cells.gx[i] * cell - rad, oy + cells.gy[i] * cell - rad, rad * 2, rad * 2);
  }
  ctx.fill();
}
