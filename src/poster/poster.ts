/**
 * Monthly poster: a 4:5 portrait (1080×1350 units, rendered at 2×) in the
 * hub's blueprint style. Stats on the left, a generated dithered plate on the
 * right in its own box (never over the numbers), the month's equity curve and
 * a strip of days below.
 */
import type { Trade } from '../db/types';
import { drawGlow, rng } from '../fx/engine';
import { dayNum, fromDayNum } from '../lib/dates';
import { fmtR, fmtRFixed, pct } from '../lib/format';
import { drawArt, type ArtInfo } from './art';

export const POSTER_W = 1080;
export const POSTER_H = 1350;
export const POSTER_SCALE = 2;

const C = { bg: '#0A0A0A', hair: '#1F1F1F', fg: '#EDEDED', muted: '#8C8C8C', faint: '#5A5A5A', pos: '#E6E3DC', neg: '#8A8A8A' };
const SERIF = '"Cormorant Garamond", Georgia, serif';
const SANS = '"Inter Tight", "Neue Montreal", system-ui, sans-serif';

const MOTTOS = [
  'Festina lente.',
  'Nulla dies sine linea.',
  'Fortuna favet patientibus.',
  'Memento mori.',
  'Per aspera ad astra.',
  'Audentes fortuna iuvat.',
  'Hora fugit.',
  'Ars longa, vita brevis.',
  'Disciplina et patientia.',
];

export interface PosterInput {
  appName: string;
  accent: string;
  month: string; // YYYY-MM
  trades: Trade[]; // all trades; the month is filtered here
}

export interface PosterResult extends ArtInfo {
  plate: number;
  motto: string;
}

export function roman(n: number) {
  const map: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, s] of map) while (n >= v) ((out += s), (n -= v));
  return out;
}

export function monthStats(trades: Trade[], month: string) {
  const mt = trades.filter((t) => t.date.startsWith(month)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt ?? 0) - (b.createdAt ?? 0)));
  const byDay = new Map<string, number>();
  let net = 0;
  let wins = 0;
  let losses = 0;
  let best = -Infinity;
  for (const t of mt) {
    net += t.r;
    if (t.r > 0) wins++;
    else if (t.r < 0) losses++;
    best = Math.max(best, t.r);
    byDay.set(t.date, (byDay.get(t.date) ?? 0) + t.r);
  }
  let bestDay = -Infinity;
  for (const v of byDay.values()) bestDay = Math.max(bestDay, v);
  return {
    trades: mt,
    byDay,
    n: mt.length,
    net,
    winRate: wins + losses ? wins / (wins + losses) : 0,
    avg: mt.length ? net / mt.length : 0,
    best: mt.length ? best : 0,
    days: byDay.size,
    bestDay: byDay.size ? bestDay : 0,
  };
}

/** Letter-spaced text (canvas letterSpacing isn't available everywhere). */
function tracked(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, align: 'left' | 'right' = 'left') {
  const widths = [...text].map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, w) => a + w, 0) + spacing * Math.max(0, text.length - 1);
  let cx = align === 'right' ? x - total : x;
  ctx.textAlign = 'left';
  [...text].forEach((ch, i) => {
    ctx.fillText(ch, cx, y);
    cx += widths[i] + spacing;
  });
  return total;
}

function fitSize(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, maxW: number, maxPx: number, minPx = 24) {
  ctx.font = font(100);
  const w = ctx.measureText(text).width || 1;
  return Math.max(minPx, Math.min(maxPx, Math.floor((maxW / w) * 100)));
}

function cross(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.strokeStyle = '#3A3A3A';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 4.5, y);
  ctx.lineTo(x + 4.5, y);
  ctx.moveTo(x, y - 4.5);
  ctx.lineTo(x, y + 4.5);
  ctx.stroke();
}

async function fontsReady() {
  const f = document.fonts;
  if (!f?.load) return;
  await Promise.all(
    [`300 italic 100px ${SERIF}`, `400 italic 40px ${SERIF}`, `200 100px ${SANS}`, `300 40px ${SANS}`, `400 20px ${SANS}`, `500 20px ${SANS}`, `400 20px "JetBrains Mono"`].map((s) =>
      f.load(s).catch(() => undefined),
    ),
  );
}

/** Render the poster into `canvas` (resized to 2160×2700). */
export async function renderPoster(canvas: HTMLCanvasElement, input: PosterInput, seed: number): Promise<PosterResult> {
  await fontsReady();
  const S = POSTER_SCALE;
  canvas.width = POSTER_W * S;
  canvas.height = POSTER_H * S;
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const r = rng(seed ^ 0x9e3779b9);
  const plate = 1 + (Math.abs(seed) % 99);
  const motto = MOTTOS[Math.floor(r() * MOTTOS.length)];
  const [y, m] = input.month.split('-').map(Number);
  const monthName = new Date(y, m - 1, 1).toLocaleString('en-GB', { month: 'long' });
  const st = monthStats(input.trades, input.month);
  const M = 64;
  const R = POSTER_W - M;

  // ── Art first (bottom layer), in its own box on the right ──
  const art = { x: 592, y: 140, w: 400, h: 628 };
  const info = await drawArt(ctx, { x: art.x * S, y: art.y * S, w: art.w * S, h: art.h * S }, seed, S);

  ctx.setTransform(S, 0, 0, S, 0, 0);
  ctx.textBaseline = 'alphabetic';

  // ── Blueprint hairlines ──
  ctx.strokeStyle = C.hair;
  ctx.lineWidth = 1;
  const H1 = 112;
  const H2 = 800;
  const H3 = 1112;
  const H4 = 1262;
  const V = 560;
  ctx.beginPath();
  for (const yy of [H1, H2, H3, H4]) {
    ctx.moveTo(0, yy + 0.5);
    ctx.lineTo(POSTER_W, yy + 0.5);
  }
  for (const xx of [M, R]) {
    ctx.moveTo(xx + 0.5, 0);
    ctx.lineTo(xx + 0.5, POSTER_H);
  }
  ctx.moveTo(V + 0.5, H1);
  ctx.lineTo(V + 0.5, H2);
  ctx.stroke();
  for (const yy of [H1, H2, H3, H4]) for (const xx of [M, R]) cross(ctx, xx + 0.5, yy + 0.5);
  cross(ctx, V + 0.5, H1 + 0.5);
  cross(ctx, V + 0.5, H2 + 0.5);

  // ── Top bar ──
  const name = (input.appName || 'Lucius').trim();
  ctx.strokeStyle = C.fg;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(M + 22, 70, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = C.fg;
  ctx.font = `300 18px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText(name[0]?.toUpperCase() ?? 'L', M + 22, 76);
  ctx.font = `500 12px ${SANS}`;
  tracked(ctx, name.toUpperCase(), M + 46, 74, 3.2);
  ctx.fillStyle = C.muted;
  ctx.font = `500 11px ${SANS}`;
  tracked(ctx, 'MONTHLY RECORD', R - 8, 74, 3, 'right');

  // ── Left column: month + numbers ──
  const L = M + 16;
  const colW = V - L - 24;
  ctx.fillStyle = C.muted;
  ctx.font = `500 11px ${SANS}`;
  tracked(ctx, `${monthName.toUpperCase()} · ${y}`, L, 176, 3);

  const title = `${monthName}.`;
  const ts = fitSize(ctx, title, (px) => `300 italic ${px}px ${SERIF}`, colW, 118);
  ctx.fillStyle = C.fg;
  ctx.font = `300 italic ${ts}px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.fillText(title, L - 4, 290);

  ctx.fillStyle = C.muted;
  ctx.font = `500 11px ${SANS}`;
  tracked(ctx, 'NET R', L, 364, 3);
  const net = st.n ? fmtRFixed(st.net) : '—';
  const ns = fitSize(ctx, net, (px) => `200 ${px}px ${SANS}`, colW, 128);
  ctx.font = `200 ${ns}px ${SANS}`;
  ctx.fillStyle = input.accent || '#A9B4D0';
  ctx.textAlign = 'left';
  ctx.fillText(net, L - 6, 364 + ns * 0.86);

  const stats: [string, string][] = [
    ['TRADES', String(st.n)],
    ['WIN RATE', st.n ? pct(st.winRate) : '—'],
    ['AVG R', st.n ? fmtR(st.avg, { digits: 2 }) : '—'],
    ['BEST TRADE', st.n ? fmtR(st.best) : '—'],
    ['DAYS TRADED', String(st.days)],
    ['BEST DAY', st.days ? fmtR(st.bestDay) : '—'],
  ];
  stats.forEach(([label, value], i) => {
    const x = L + (i % 2) * (colW / 2 + 8);
    const yy = 560 + Math.floor(i / 2) * 76;
    ctx.fillStyle = C.faint;
    ctx.font = `500 10px ${SANS}`;
    tracked(ctx, label, x, yy, 2.6);
    ctx.fillStyle = C.fg;
    ctx.font = `300 30px ${SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText(value, x, yy + 38);
  });

  // ── Curve of the month ──
  ctx.fillStyle = C.muted;
  ctx.font = `500 11px ${SANS}`;
  tracked(ctx, 'THE CURVE', L, 840, 3);
  ctx.fillStyle = C.faint;
  ctx.font = `400 italic 16px ${SERIF}`;
  ctx.textAlign = 'right';
  ctx.fillText(`Pl. ${roman(plate)} — ${info.motif}`, R - 16, 840);

  const ch = { x: L, y: 872, w: R - 16 - L, h: 196 };
  const daysIn = new Date(y, m, 0).getDate();
  const perDay = new Map<string, number>();
  for (const t of st.trades) perDay.set(t.date, (perDay.get(t.date) ?? 0) + 1);
  const seen = new Map<string, number>();
  const pts: { d: number; c: number; r: number }[] = [{ d: 0, c: 0, r: 0 }];
  let cum = 0;
  for (const t of st.trades) {
    const k = seen.get(t.date) ?? 0;
    seen.set(t.date, k + 1);
    const day = Number(t.date.slice(8, 10));
    cum += t.r;
    pts.push({ d: day - 1 + (k + 1) / (perDay.get(t.date)! + 1), c: cum, r: t.r });
  }
  const lo = Math.min(0, ...pts.map((p) => p.c));
  const hi = Math.max(1, ...pts.map((p) => p.c));
  const px = (d: number) => ch.x + (d / daysIn) * ch.w;
  const py = (c: number) => ch.y + ch.h - ((c - lo) / (hi - lo || 1)) * ch.h * 0.88 - ch.h * 0.06;
  // zero line
  ctx.strokeStyle = '#2C2C2C';
  ctx.setLineDash([2, 5]);
  ctx.beginPath();
  ctx.moveTo(ch.x, py(0) + 0.5);
  ctx.lineTo(ch.x + ch.w, py(0) + 0.5);
  ctx.stroke();
  ctx.setLineDash([]);
  if (pts.length > 1) {
    const path = new Path2D();
    pts.forEach((p, i) => (i ? path.lineTo(px(p.d), py(p.c)) : path.moveTo(px(p.d), py(p.c))));
    const area = new Path2D(path);
    area.lineTo(px(pts[pts.length - 1].d), ch.y + ch.h);
    area.lineTo(px(0), ch.y + ch.h);
    area.closePath();
    const grad = ctx.createLinearGradient(0, ch.y, 0, ch.y + ch.h);
    grad.addColorStop(0, 'rgba(255,255,255,0.09)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fill(area);
    ctx.lineJoin = 'round';
    for (const [w, a] of [[9, 0.035], [5, 0.07], [2.6, 0.16]] as const) {
      ctx.strokeStyle = `rgba(255,255,255,${a})`;
      ctx.lineWidth = w;
      ctx.stroke(path);
    }
    ctx.strokeStyle = 'rgba(237,237,237,0.95)';
    ctx.lineWidth = 1.3;
    ctx.stroke(path);
    pts.slice(1).forEach((p) => {
      ctx.fillStyle = p.r >= 0 ? C.pos : C.neg;
      ctx.beginPath();
      ctx.arc(px(p.d), py(p.c), 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
    const last = pts[pts.length - 1];
    drawGlow(ctx, px(last.d), py(last.c), 26, 0.9);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(px(last.d), py(last.c), 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = C.faint;
    ctx.font = `400 italic 18px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText('No trades this month.', ch.x + ch.w / 2, ch.y + ch.h / 2);
  }
  ctx.fillStyle = C.faint;
  ctx.font = `400 10px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText(`1 ${monthName.slice(0, 3)}`, ch.x, ch.y + ch.h + 22);
  ctx.textAlign = 'right';
  ctx.fillText(`${daysIn} ${monthName.slice(0, 3)}`, ch.x + ch.w, ch.y + ch.h + 22);

  // ── Days strip ──
  ctx.fillStyle = C.muted;
  ctx.font = `500 11px ${SANS}`;
  tracked(ctx, 'DAYS', L, 1150, 3);
  const gap = 4;
  const sw = (ch.w - gap * (daysIn - 1)) / daysIn;
  const maxAbs = Math.max(1, ...[...st.byDay.values()].map(Math.abs));
  for (let d = 1; d <= daysIn; d++) {
    const iso = `${input.month}-${String(d).padStart(2, '0')}`;
    const v = st.byDay.get(iso);
    const x = ch.x + (d - 1) * (sw + gap);
    const yy = 1172;
    const hh = 34;
    const weekend = [0, 6].includes(fromDayNum(dayNum(iso)).getDay());
    if (v === undefined) {
      ctx.strokeStyle = weekend ? '#151515' : '#222';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, yy + 0.5, sw - 1, hh - 1);
    } else if (v >= 0) {
      const k = Math.min(1, Math.abs(v) / maxAbs);
      ctx.fillStyle = `rgba(237,237,237,${(0.12 + 0.75 * k).toFixed(3)})`;
      ctx.fillRect(x, yy, sw, hh);
      if (k > 0.7) drawGlow(ctx, x + sw / 2, yy + hh / 2, 18, 0.25);
    } else {
      ctx.fillStyle = '#141414';
      ctx.fillRect(x, yy, sw, hh);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, yy, sw, hh);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      for (let o = -hh; o < sw + hh; o += 5) {
        ctx.beginPath();
        ctx.moveTo(x + o, yy + hh);
        ctx.lineTo(x + o + hh, yy);
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = '#2E2E2E';
      ctx.strokeRect(x + 0.5, yy + 0.5, sw - 1, hh - 1);
    }
    if (d === 1 || d % 5 === 0 || d === daysIn) {
      ctx.fillStyle = C.faint;
      ctx.font = `400 9px ${SANS}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(d), x + sw / 2, yy + hh + 16);
    }
  }

  // ── Footer ──
  ctx.fillStyle = C.muted;
  ctx.font = `400 italic 22px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.fillText(motto, L, 1306);
  ctx.fillStyle = C.faint;
  ctx.font = `500 10px ${SANS}`;
  tracked(ctx, `${name.toUpperCase()} · Nº ${String(plate).padStart(2, '0')}`, R - 16, 1304, 2.6, 'right');

  return { ...info, plate, motto };
}
