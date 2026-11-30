import type { Trade } from '../../db/types';
import { dayNum, fmtDayNum, fromDayNum, monthName, todayISO } from '../../lib/dates';
import { fmtR } from '../../lib/format';

export interface ChartPoint {
  x: number;
  y: number;
  cum: number;
  /** fractional day number (for the header date) */
  day: number;
  trade?: Trade;
}

export interface ChartLabel {
  k: number; // trade index (1-based, matches points[k])
  text: string;
  positive: boolean;
  x: number; // label centre x
  y: number; // label baseline-centre y
  px: number; // anchor point
  py: number;
  level: number;
  dir: 1 | -1; // -1 = above, 1 = below
  w: number;
}

export interface Tick {
  pos: number;
  label: string;
  major: boolean;
}

export interface Geometry {
  width: number;
  height: number;
  m: { l: number; r: number; t: number; b: number };
  points: ChartPoint[];
  /** Cumulative arc length (px) along the line at each point — drives constant-speed drawing. */
  S: number[];
  path: string;
  area: string;
  labels: ChartLabel[];
  xTicks: Tick[];
  yTicks: Tick[];
  zeroY: number;
  todayX: number;
  dayToX: (d: number) => number;
  xToDay: (x: number) => number;
  firstDay: number;
}

export const LABEL_H = 13;

/** "Nice" step for a range (1, 2, 5 × 10^n). */
function niceStep(range: number, target: number) {
  const raw = range / Math.max(1, target);
  const mag = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  const norm = raw / mag;
  return (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
}

export function buildGeometry(trades: Trade[], width: number, height: number, compact: boolean): Geometry {
  const m = { l: compact ? 36 : 52, r: compact ? 14 : 28, t: 44, b: 34 };
  const iw = Math.max(10, width - m.l - m.r);
  const ih = Math.max(10, height - m.t - m.b);

  const today = dayNum(todayISO());
  const first = trades.length ? dayNum(trades[0].date) : today - 30;
  const last = trades.length ? dayNum(trades[trades.length - 1].date) : today;
  let d0 = first;
  let d1 = Math.max(today, last) + 1;
  if (d1 - d0 < 7) d0 = d1 - 7;

  // Trade x positions (spread multiple trades in a day across that day).
  const byDay = new Map<string, number>();
  for (const t of trades) byDay.set(t.date, (byDay.get(t.date) ?? 0) + 1);
  const seen = new Map<string, number>();
  const cum: number[] = [0];
  const days: number[] = [first];
  for (const t of trades) {
    const k = seen.get(t.date) ?? 0;
    seen.set(t.date, k + 1);
    const cnt = byDay.get(t.date)!;
    days.push(dayNum(t.date) + (k + 1) / (cnt + 1));
    cum.push(cum[cum.length - 1] + t.r);
  }

  let yMin = Math.min(0, ...cum);
  let yMax = Math.max(0, ...cum);
  if (yMax - yMin < 4) yMax = yMin + 4;
  const step = niceStep(yMax - yMin, compact ? 4 : 6);
  yMin = Math.floor((yMin - (yMax - yMin) * 0.08) / step) * step;
  yMax = Math.ceil((yMax + (yMax - yMin) * 0.1) / step) * step;

  const dayToX = (d: number) => m.l + ((d - d0) / (d1 - d0)) * iw;
  const xToDay = (x: number) => d0 + ((x - m.l) / iw) * (d1 - d0);
  const rToY = (r: number) => m.t + (1 - (r - yMin) / (yMax - yMin)) * ih;

  const points: ChartPoint[] = cum.map((c, i) => ({ x: dayToX(days[i]), y: rToY(c), cum: c, day: days[i], trade: i ? trades[i - 1] : undefined }));

  const S: number[] = [0];
  for (let i = 1; i < points.length; i++) S.push(S[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));

  let path = '';
  points.forEach((p, i) => (path += `${i ? 'L' : 'M'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`));
  const bottom = m.t + ih;
  const area = points.length ? `${path}L${points[points.length - 1].x.toFixed(2)} ${bottom}L${points[0].x.toFixed(2)} ${bottom}Z` : '';

  // Y ticks
  const yTicks: Tick[] = [];
  for (let v = yMin; v <= yMax + 1e-9; v += step) yTicks.push({ pos: rToY(v), label: fmtR(v, { digits: step < 1 ? 1 : 0 }), major: Math.abs(v) < 1e-9 });

  // X ticks
  const span = d1 - d0;
  const xTicks: Tick[] = [];
  if (span <= 12) {
    for (let d = Math.ceil(d0); d <= d1; d++) xTicks.push({ pos: dayToX(d), label: fmtDayNum(d, false), major: true });
  } else if (span <= 50) {
    for (let d = Math.ceil(d0); d <= d1; d++) {
      const date = fromDayNum(d);
      if (date.getDay() === 1) xTicks.push({ pos: dayToX(d), label: fmtDayNum(d, false), major: true });
    }
  } else {
    const monthsStep = span <= 240 ? 1 : span <= 540 ? 3 : 6;
    const start = fromDayNum(Math.floor(d0));
    let y = start.getFullYear();
    let mo = start.getMonth();
    let firstLabel = true;
    for (let guard = 0; guard < 200; guard++) {
      const d = dayNum(`${y}-${String(mo + 1).padStart(2, '0')}-01`);
      if (d > d1) break;
      if (d >= d0 && mo % monthsStep === 0) {
        xTicks.push({ pos: dayToX(d), label: firstLabel || mo === 0 ? `${monthName(mo)} ${y}` : monthName(mo), major: true });
        firstLabel = false;
      }
      // Minor weekly lines for short spans
      if (monthsStep === 1) {
        for (const off of [7, 14, 21]) {
          const md = d + off;
          if (md > d0 && md < d1) xTicks.push({ pos: dayToX(md), label: '', major: false });
        }
      }
      mo++;
      if (mo > 11) {
        mo = 0;
        y++;
      }
    }
  }

  const labels = layoutLabels(points, m, width, height, compact);

  return { width, height, m, points, S, path, area, labels, xTicks, yTicks, zeroY: rToY(0), todayX: dayToX(today + 1), dayToX, xToDay, firstDay: first };
}

/**
 * Place "+1.4R" labels next to their points without overlapping:
 * wins prefer above, losses prefer below; clusters stack outward in levels.
 */
function layoutLabels(points: ChartPoint[], m: Geometry['m'], width: number, height: number, compact: boolean): ChartLabel[] {
  const n = points.length - 1;
  if (n <= 0) return [];
  const showAll = n <= (compact ? 14 : 140);
  const minAbs = compact ? 1.5 : 2;
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
  const labels: ChartLabel[] = [];
  const charW = 5.7;
  const gap = 9;
  const maxLevel = 5;
  for (let k = 1; k <= n; k++) {
    const p = points[k];
    const r = p.trade!.r;
    if (!showAll && Math.abs(r) < minAbs && k !== n) continue;
    const text = fmtR(r);
    const w = text.length * charW + 6;
    const pref: 1 | -1 = r >= 0 ? -1 : 1;
    let best: ChartLabel | null = null;
    for (const dir of [pref, (-pref) as 1 | -1]) {
      for (let level = 0; level <= maxLevel; level++) {
        const cy = p.y + dir * (gap + LABEL_H / 2 + level * (LABEL_H + 2));
        let cx = p.x;
        cx = Math.max(m.l + w / 2, Math.min(width - m.r - w / 2 + 10, cx));
        const box = { x0: cx - w / 2 - 1, x1: cx + w / 2 + 1, y0: cy - LABEL_H / 2, y1: cy + LABEL_H / 2 };
        if (box.y0 < 4 || box.y1 > height - m.b + 2) continue;
        const hit = placed.some((b) => b.x0 < box.x1 && b.x1 > box.x0 && b.y0 < box.y1 && b.y1 > box.y0);
        if (!hit) {
          best = { k, text, positive: r >= 0, x: cx, y: cy, px: p.x, py: p.y, level, dir, w };
          break;
        }
      }
      if (best) break;
    }
    if (!best) {
      // Give up gracefully: stack at max level in the preferred direction.
      const cy = p.y + pref * (gap + LABEL_H / 2 + maxLevel * (LABEL_H + 2));
      best = { k, text, positive: r >= 0, x: p.x, y: Math.max(10, Math.min(height - m.b - 6, cy)), px: p.x, py: p.y, level: maxLevel, dir: pref, w };
    }
    placed.push({ x0: best.x - best.w / 2 - 1, x1: best.x + best.w / 2 + 1, y0: best.y - LABEL_H / 2, y1: best.y + LABEL_H / 2 });
    labels.push(best);
  }
  return labels;
}

/** Point on the line at arc length s (px), with interpolated cumulative R and day. */
export function pointAtS(g: Geometry, s: number) {
  const { points: P, S } = g;
  if (P.length === 1 || s <= 0) return { x: P[0].x, y: P[0].y, cum: P[0].cum, day: P[0].day, seg: 0 };
  const total = S[S.length - 1];
  if (s >= total) {
    const p = P[P.length - 1];
    return { x: p.x, y: p.y, cum: p.cum, day: p.day, seg: P.length - 1 };
  }
  // Binary search for the segment containing s
  let lo = 0;
  let hi = S.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (S[mid] <= s) lo = mid;
    else hi = mid;
  }
  const a = P[lo];
  const b = P[hi];
  const f = S[hi] > S[lo] ? (s - S[lo]) / (S[hi] - S[lo]) : 1;
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, cum: a.cum + (b.cum - a.cum) * f, day: a.day + (b.day - a.day) * f, seg: lo };
}

/** Arc length at screen x (the line is monotonic in x). */
export function sAtX(g: Geometry, x: number) {
  const { points: P, S } = g;
  if (x <= P[0].x) return 0;
  for (let i = 0; i < P.length - 1; i++) {
    if (x <= P[i + 1].x) {
      const span = P[i + 1].x - P[i].x;
      return S[i] + (S[i + 1] - S[i]) * (span > 0 ? (x - P[i].x) / span : 1);
    }
  }
  return S[S.length - 1];
}

/** Path for the trailing `len` px of the line behind arc length s (the bright "comet"). */
export function trailPath(g: Geometry, s: number, len: number) {
  const head = pointAtS(g, s);
  const tail = pointAtS(g, Math.max(0, s - len));
  let d = `M${tail.x.toFixed(2)} ${tail.y.toFixed(2)}`;
  for (let i = tail.seg + 1; i <= head.seg; i++) d += `L${g.points[i].x.toFixed(2)} ${g.points[i].y.toFixed(2)}`;
  d += `L${head.x.toFixed(2)} ${head.y.toFixed(2)}`;
  return { d, tail, head };
}
