import type { Currency } from '../db/types';

export const MINUS = '−';

/** "+2.1R" / "−1R" — trims a trailing .0 */
export function fmtR(r: number, opts: { sign?: boolean; digits?: number; unit?: boolean } = {}): string {
  const { sign = true, digits = 1, unit = true } = opts;
  const v = Math.abs(r) < 0.05 && digits === 1 ? 0 : r;
  let s = Math.abs(v).toFixed(digits);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  const pre = v > 0 ? (sign ? '+' : '') : v < 0 ? MINUS : '';
  return `${pre}${s}${unit ? 'R' : ''}`;
}

/** Fixed-decimal R for counters (no trimming → no width jumps). */
export function fmtRFixed(r: number, digits = 1): string {
  const pre = r > 0.0001 ? '+' : r < -0.0001 ? MINUS : '';
  return `${pre}${Math.abs(r).toFixed(digits)}R`;
}

const SYMBOL: Record<Currency, string> = { GBP: '£', USD: '$' };

export function fmtMoney(v: number, cur: Currency, opts: { sign?: boolean; decimals?: number } = {}): string {
  const { sign = false, decimals } = opts;
  const abs = Math.abs(v);
  const d = decimals ?? (abs >= 100 || Number.isInteger(Math.round(abs * 100) / 100) ? 0 : 2);
  const body = abs.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pre = v < -0.004 ? MINUS : sign && v > 0.004 ? '+' : '';
  return `${pre}${SYMBOL[cur]}${body}`;
}

/** 100000 → "100k", 1500000 → "1.5M" */
export function fmtSize(n: number): string {
  if (!n) return '—';
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1000) return `${+(n / 1000).toFixed(1)}k`;
  return String(n);
}

export function pct(v: number, digits = 0) {
  return `${(v * 100).toFixed(digits)}%`;
}

export function uid() {
  return Math.random().toString(36).slice(2, 10);
}
