/**
 * Generative "plates" for the monthly poster: a random Renaissance motif,
 * ordered-dithered into white dots (or ASCII glyphs), drawn inside a box.
 * Every call with a new seed gives a different composition.
 */
import { drawGlow, drawRoundDots, rng } from '../fx/engine';
import { renderBust } from '../fx/bust';
import { applyLevels, ASCII_RAMP, columnImage, ditherCells, loadFirstImage, rasterize, type Raster } from '../fx/dither';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ArtInfo {
  motif: string; // Latin-ish plate title, e.g. "Busto"
  style: 'dots' | 'ascii';
}

type Rand = () => number;
const pick = <T>(r: Rand, xs: T[]) => xs[Math.floor(r() * xs.length) % xs.length];
const between = (r: Rand, a: number, b: number) => a + (b - a) * r();

/* ─────────────────────────── sources (greyscale rasters) ─────────────────────────── */

function canvasRaster(cols: number, rows: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, align: 'bottom' | 'center' = 'bottom'): Raster {
  // Draw at 4× the grid resolution, then sample down to one value per cell.
  const W = cols * 4;
  const H = rows * 4;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  draw(g, W, H);
  return rasterize({ kind: 'image', img: c, w: W, h: H, procedural: true }, cols, rows, 'contain', align);
}

/** Horizontal "lit from one side" gradient, like the SVG column's cylinder shading. */
function sideLight(g: CanvasRenderingContext2D, x0: number, x1: number, flip: boolean) {
  const gr = g.createLinearGradient(flip ? x1 : x0, 0, flip ? x0 : x1, 0);
  gr.addColorStop(0, '#2a2a2a');
  gr.addColorStop(0.18, '#9a9a9a');
  gr.addColorStop(0.36, '#f0f0f0');
  gr.addColorStop(0.62, '#8a8a8a');
  gr.addColorStop(1, '#1e1e1e');
  return gr;
}

async function columns(r: Rand, cols: number, rows: number, mode: 'staggered' | 'temple'): Promise<Raster> {
  const flip = r() < 0.5;
  const n = mode === 'temple' ? pick(r, [3, 4, 4]) : pick(r, [2, 3, 3]);
  const shafts = mode === 'temple' ? Array(n).fill(between(r, 420, 520)) : Array.from({ length: n }, () => between(r, 300, 560));
  const imgs = await Promise.all(shafts.map((s) => columnImage({ shaft: Math.round(s / 20) * 20, lightDeg: flip ? 38 : -38, flutes: pick(r, [20, 24, 24, 28]) })));
  const pediment = mode === 'temple' && r() < 0.7;
  return canvasRaster(cols, rows, (g, W, H) => {
    const base = H * 0.97;
    const stepH = mode === 'temple' ? H * 0.025 : 0;
    // Stylobate (steps)
    if (mode === 'temple') {
      for (let i = 0; i < 3; i++) {
        const inset = i * W * 0.025;
        g.fillStyle = sideLight(g, inset, W - inset, flip);
        g.fillRect(inset, base - stepH * (i + 1), W - inset * 2, stepH);
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.fillRect(inset, base - stepH * (i + 1), W - inset * 2, 2);
      }
    }
    const floor = base - stepH * 3;
    const slot = (W * (mode === 'temple' ? 0.9 : 1)) / n;
    const x0 = mode === 'temple' ? W * 0.05 : 0;
    // Column heights: temple = equal and tall; staggered = varied
    const topY: number[] = [];
    imgs.forEach((img, i) => {
      if (!img) return;
      const avail = mode === 'temple' ? floor * (pediment ? 0.62 : 0.78) : floor * between(r, 0.55, 0.98);
      const s = Math.min((slot * 0.86) / img.naturalWidth, avail / img.naturalHeight);
      const w = img.naturalWidth * s;
      const h = img.naturalHeight * s;
      const x = x0 + slot * i + (slot - w) / 2;
      g.drawImage(img, x, floor - h, w, h);
      topY.push(floor - h);
    });
    if (mode === 'temple' && topY.length) {
      const top = Math.min(...topY);
      const entH = H * 0.07;
      // Architrave, frieze (with dentils) and cornice
      g.fillStyle = sideLight(g, 0, W, flip);
      g.fillRect(W * 0.03, top - entH, W * 0.94, entH);
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(W * 0.03, top - entH * 0.45, W * 0.94, 2);
      for (let x = W * 0.04; x < W * 0.96; x += W * 0.03) {
        g.fillStyle = 'rgba(255,255,255,0.5)';
        g.fillRect(x, top - entH * 0.42, W * 0.014, entH * 0.18);
      }
      g.fillStyle = sideLight(g, 0, W, flip);
      g.fillRect(W * 0.01, top - entH * 1.25, W * 0.98, entH * 0.28);
      if (pediment) {
        const peak = top - entH * 1.25 - H * 0.17;
        g.beginPath();
        g.moveTo(W * 0.01, top - entH * 1.25);
        g.lineTo(W / 2, peak);
        g.lineTo(W * 0.99, top - entH * 1.25);
        g.closePath();
        g.fillStyle = sideLight(g, 0, W, flip);
        g.fill();
        // Tympanum (recessed)
        g.beginPath();
        g.moveTo(W * 0.09, top - entH * 1.3);
        g.lineTo(W / 2, peak + H * 0.035);
        g.lineTo(W * 0.91, top - entH * 1.3);
        g.closePath();
        g.fillStyle = 'rgba(0,0,0,0.55)';
        g.fill();
        // A small acroterion / rosette in the tympanum
        g.beginPath();
        g.arc(W / 2, top - entH * 1.3 - H * 0.045, W * 0.025, 0, Math.PI * 2);
        g.fillStyle = 'rgba(255,255,255,0.75)';
        g.fill();
      }
    }
  });
}

async function capital(r: Rand, cols: number, rows: number): Promise<Raster> {
  const flip = r() < 0.5;
  const img = await columnImage({ shaft: 360, lightDeg: flip ? 38 : -38, flutes: 24 });
  return canvasRaster(
    cols,
    rows,
    (g, W, H) => {
      if (!img) return;
      // The top of the column (abacus, volutes, acanthus and a little shaft), enlarged.
      const cropH = img.naturalHeight * between(r, 0.3, 0.42);
      const s = Math.min(W / img.naturalWidth, H / cropH);
      const w = img.naturalWidth * s;
      g.drawImage(img, 0, 0, img.naturalWidth, cropH, (W - w) / 2, (H - cropH * s) / 2, w, cropH * s);
    },
    'center',
  );
}

function arch(r: Rand, cols: number, rows: number): Raster {
  const flip = r() < 0.5;
  const nv = pick(r, [11, 13, 15]);
  return canvasRaster(cols, rows, (g, W, H) => {
    const pierW = W * 0.2;
    const top = H * 0.18;
    const spring = H * 0.48;
    const inner = (W - pierW * 2) / 2;
    const cx = W / 2;
    // Piers
    g.fillStyle = sideLight(g, 0, pierW, flip);
    g.fillRect(0, spring, pierW, H - spring);
    g.fillStyle = sideLight(g, W - pierW, W, flip);
    g.fillRect(W - pierW, spring, pierW, H - spring);
    // Impost blocks
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillRect(0, spring - 6, pierW + 6, 8);
    g.fillRect(W - pierW - 6, spring - 6, pierW + 6, 8);
    // Voussoirs
    const r1 = inner;
    const r2 = inner + pierW * 0.75;
    for (let k = 0; k < nv; k++) {
      const a0 = Math.PI + (k / nv) * Math.PI;
      const a1 = Math.PI + ((k + 1) / nv) * Math.PI;
      g.beginPath();
      g.arc(cx, spring, r2, a0 + 0.006, a1 - 0.006);
      g.arc(cx, spring, r1, a1 - 0.006, a0 + 0.006, true);
      g.closePath();
      const mid = (a0 + a1) / 2;
      const lit = 0.5 + 0.45 * Math.max(0, Math.cos(mid - (flip ? -0.4 : Math.PI + 0.4)));
      const keystone = k === Math.floor(nv / 2);
      const v = Math.round(255 * Math.min(1, keystone ? lit + 0.3 : lit));
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fill();
    }
    // Wall above the arch
    g.fillStyle = 'rgba(120,120,120,0.35)';
    g.fillRect(0, top, W, Math.max(0, spring - r2 - top));
    // Entablature
    g.fillStyle = sideLight(g, 0, W, flip);
    g.fillRect(0, top - H * 0.06, W, H * 0.06);
  });
}

function globe(r: Rand, cols: number, rows: number): Raster {
  const tilt = between(r, -0.6, 0.6);
  const lx = between(r, -0.55, -0.2) * (r() < 0.5 ? 1 : -1);
  return canvasRaster(
    cols,
    rows,
    (g, W, H) => {
      const R = Math.min(W, H) * 0.34;
      const cx = W / 2;
      const cy = H * 0.5;
      const ringR = R * 1.45;
      const ringW = R * 0.07;
      const ringBack = () => {
        g.save();
        g.translate(cx, cy);
        g.rotate(tilt);
        g.beginPath();
        g.ellipse(0, 0, ringR, ringR * 0.28, 0, Math.PI, Math.PI * 2);
        g.strokeStyle = 'rgba(200,200,200,0.55)';
        g.lineWidth = ringW;
        g.stroke();
        g.restore();
      };
      const ringFront = () => {
        g.save();
        g.translate(cx, cy);
        g.rotate(tilt);
        g.beginPath();
        g.ellipse(0, 0, ringR, ringR * 0.28, 0, 0, Math.PI);
        g.strokeStyle = 'rgba(255,255,255,0.95)';
        g.lineWidth = ringW;
        g.stroke();
        g.restore();
      };
      ringBack();
      const gr = g.createRadialGradient(cx + lx * R, cy - R * 0.35, R * 0.05, cx, cy, R);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.45, '#9a9a9a');
      gr.addColorStop(0.85, '#2a2a2a');
      gr.addColorStop(1, '#3a3a3a');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(cx, cy, R, 0, Math.PI * 2);
      g.fill();
      // Meridians
      g.strokeStyle = 'rgba(0,0,0,0.35)';
      g.lineWidth = Math.max(1, R * 0.012);
      for (let k = 1; k < 4; k++) {
        g.beginPath();
        g.ellipse(cx, cy, R * Math.cos((k * Math.PI) / 8), R, 0, 0, Math.PI * 2);
        g.stroke();
      }
      ringFront();
    },
    'center',
  );
}

let photoCache: Promise<HTMLImageElement | null> | null = null;
const userFigure = () => (photoCache ??= loadFirstImage(['/figures/bust', '/figures/statue']));

/* ─────────────────────────── direct-dot motifs ─────────────────────────── */

function drawOrbis(ctx: CanvasRenderingContext2D, box: Box, r: Rand, scale: number) {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h * 0.5;
  const maxR = Math.min(box.w, box.h) * 0.46;
  const rings = 3 + Math.floor(r() * 3);
  const xs: number[] = [];
  const ys: number[] = [];
  const as: number[] = [];
  const rs: number[] = [];
  for (let k = 0; k < rings; k++) {
    const rad = maxR * (0.35 + (0.65 * (k + 1)) / rings) * between(r, 0.92, 1.04);
    const n = Math.round(rad * 0.7);
    const squash = between(r, 0.95, 1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.03;
      xs.push(cx + Math.cos(a) * rad);
      ys.push(cy + Math.sin(a) * rad * squash);
      as.push(between(r, 0.25, 0.85));
      rs.push(between(r, 0.8, 1.5) * scale);
    }
  }
  for (let i = 0; i < 160; i++) {
    const g = (r() + r() + r()) / 3 - 0.5;
    const a = r() * Math.PI * 2;
    const d = Math.abs(g) * maxR * 0.42;
    xs.push(cx + Math.cos(a) * d);
    ys.push(cy + Math.sin(a) * d);
    as.push(between(r, 0.45, 1));
    rs.push(between(r, 0.9, 1.7) * scale);
  }
  drawGlow(ctx, cx, cy, maxR * 0.45, 0.22);
  drawRoundDots(ctx, xs.length, xs, ys, as, rs);
  // A few travellers with trails between the rings
  for (let t = 0; t < 4; t++) {
    const a = r() * Math.PI * 2;
    const d0 = maxR * between(r, 0.15, 0.4);
    const d1 = maxR * between(r, 0.6, 1);
    for (let s = 0; s < 14; s++) {
      const k = s / 13;
      const d = d0 + (d1 - d0) * k;
      ctx.fillStyle = `rgba(255,255,255,${(0.08 + 0.6 * k).toFixed(3)})`;
      ctx.fillRect(cx + Math.cos(a + k * 0.4) * d - scale, cy + Math.sin(a + k * 0.4) * d - scale, 2 * scale, 2 * scale);
    }
    drawGlow(ctx, cx + Math.cos(a + 0.4) * d1, cy + Math.sin(a + 0.4) * d1, 9 * scale, 0.7);
  }
}

function drawSphaera(ctx: CanvasRenderingContext2D, box: Box, r: Rand, scale: number) {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h * 0.5;
  const R = Math.min(box.w, box.h) * 0.36;
  const rot = r() * Math.PI * 2;
  const tilt = between(r, 0.2, 0.6);
  const N = 900;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const xs: number[] = [];
  const ys: number[] = [];
  const as: number[] = [];
  const rs: number[] = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const th = golden * i;
    const x = Math.cos(th) * rad;
    const z = Math.sin(th) * rad;
    const x1 = x * Math.cos(rot) + z * Math.sin(rot);
    const z1 = -x * Math.sin(rot) + z * Math.cos(rot);
    const y2 = y * Math.cos(tilt) - z1 * Math.sin(tilt);
    const z2 = y * Math.sin(tilt) + z1 * Math.cos(tilt);
    const depth = (z2 + 1) / 2;
    xs.push(cx + x1 * R);
    ys.push(cy + y2 * R);
    as.push((0.15 + depth * 0.85) * between(r, 0.6, 1));
    rs.push((0.6 + depth * 1.1) * scale);
  }
  drawGlow(ctx, cx, cy, R * 1.3, 0.1);
  drawRoundDots(ctx, xs.length, xs, ys, as, rs);
  // Payout burst
  const a = r() * Math.PI * 2;
  for (let i = 0; i < 14; i++) {
    const d = R * between(r, 1.08, 1.6);
    const aa = a + between(r, -0.25, 0.25);
    ctx.fillStyle = `rgba(255,255,255,${between(r, 0.3, 0.9).toFixed(2)})`;
    ctx.fillRect(cx + Math.cos(aa) * d, cy + Math.sin(aa) * d, 1.6 * scale, 1.6 * scale);
  }
}

/* ─────────────────────────── dither + draw ─────────────────────────── */

function drawRaster(ctx: CanvasRenderingContext2D, box: Box, raster: Raster, r: Rand, style: 'dots' | 'ascii', mirror: boolean) {
  const { cols, rows } = raster;
  const vals = applyLevels(raster, { contrast: between(r, 1.05, 1.3), gamma: between(r, 0.85, 1.1), floor: 0.05, edgeFade: 0 });
  const cells = ditherCells(vals, cols, rows, style);
  const cw = box.w / cols;
  const ch = box.h / rows;
  const n = cells.count;
  const X = (gx: number) => (mirror ? box.x + box.w - (gx + 0.5) * cw : box.x + (gx + 0.5) * cw);
  if (style === 'dots') {
    const xs = new Float32Array(n);
    const ys = new Float32Array(n);
    const as = new Float32Array(n);
    const rs = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const v = cells.v[i];
      xs[i] = X(cells.gx[i]);
      ys[i] = box.y + (cells.gy[i] + 0.5) * ch;
      as[i] = 0.3 + 0.7 * v;
      rs[i] = Math.max(0.6, cw * (0.16 + 0.14 * v));
    }
    drawRoundDots(ctx, n, xs, ys, as, rs);
    for (let i = 0; i < n; i += 1) {
      if (cells.v[i] > 0.9 && r() < 0.03) drawGlow(ctx, xs[i], ys[i], cw * 2.2, 0.18);
    }
  } else {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(ch * 1.15)}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.fillStyle = '#fff';
    for (let i = 0; i < n; i++) {
      ctx.globalAlpha = 0.3 + 0.7 * cells.v[i];
      ctx.fillText(ASCII_RAMP[cells.glyph[i]], X(cells.gx[i]), box.y + (cells.gy[i] + 0.5) * ch);
    }
    ctx.restore();
  }
}

type Motif = { title: string; weight: number; kind: 'raster' | 'direct'; make?: (r: Rand, cols: number, rows: number) => Promise<Raster> | Raster; draw?: (ctx: CanvasRenderingContext2D, box: Box, r: Rand, scale: number) => void };

/**
 * Draw a random plate into `box` (output pixels). `scale` = output px per
 * poster unit, used for dot sizes. Returns what was drawn, for the caption.
 */
export async function drawArt(ctx: CanvasRenderingContext2D, box: Box, seed: number, scale: number): Promise<ArtInfo> {
  const r = rng(seed);
  const photo = await userFigure();
  const motifs: Motif[] = [
    { title: 'Busto', weight: 3, kind: 'raster', make: (rr, c, h) => {
      const angle = between(rr, -0.85, 0.85);
      const light: [number, number, number] = [between(rr, -0.7, 0.7), between(rr, 0.3, 0.8), between(rr, 0.5, 0.9)];
      const { lum, alpha } = renderBust(c, h, angle, undefined, { light, padding: 0.06 });
      return { cols: c, rows: h, lum, alpha, hasAlpha: true };
    } },
    { title: 'Colonnato', weight: 2, kind: 'raster', make: (rr, c, h) => columns(rr, c, h, 'staggered') },
    { title: 'Tempio', weight: 2, kind: 'raster', make: (rr, c, h) => columns(rr, c, h, 'temple') },
    { title: 'Arco', weight: 1.5, kind: 'raster', make: arch },
    { title: 'Capitello', weight: 1.5, kind: 'raster', make: capital },
    { title: 'Globo', weight: 1.5, kind: 'raster', make: globe },
    { title: 'Sphaera', weight: 1, kind: 'direct', draw: drawSphaera },
    { title: 'Orbis', weight: 1, kind: 'direct', draw: drawOrbis },
  ];
  if (photo)
    motifs.push({ title: 'Figura', weight: 2.5, kind: 'raster', make: (_rr, c, h) => {
      const rs = rasterize({ kind: 'image', img: photo, w: photo.naturalWidth, h: photo.naturalHeight, procedural: false }, c, h, 'contain', 'bottom');
      return { ...rs, hasAlpha: true };
    } });

  const total = motifs.reduce((a, m) => a + m.weight, 0);
  let roll = r() * total;
  let m = motifs[0];
  for (const mm of motifs) {
    if ((roll -= mm.weight) <= 0) {
      m = mm;
      break;
    }
  }

  // Soft halo behind the figure
  drawGlow(ctx, box.x + box.w / 2, box.y + box.h * 0.45, Math.min(box.w, box.h) * 0.55, 0.06);

  if (m.kind === 'direct') {
    m.draw!(ctx, box, r, scale);
    return { motif: m.title, style: 'dots' };
  }
  const style: 'dots' | 'ascii' = r() < 0.2 ? 'ascii' : 'dots';
  const cellPx = style === 'ascii' ? between(r, 13, 17) * (scale / 2) : between(r, 7, 10.5) * (scale / 2);
  const cols = Math.max(20, Math.round(box.w / cellPx));
  const rows = Math.max(20, Math.round(box.h / cellPx));
  const raster = await m.make!(r, cols, rows);
  drawRaster(ctx, box, raster, r, style, r() < 0.5 && m.title !== 'Figura');
  return { motif: m.title, style };
}
