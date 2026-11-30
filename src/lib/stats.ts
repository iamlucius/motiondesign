import type { Trade } from '../db/types';

/** Trades in chronological order (date, then creation). */
export function chronological(trades: Trade[]): Trade[] {
  return [...trades].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt ?? 0) - (b.createdAt ?? 0) || (a.id ?? 0) - (b.id ?? 0)));
}

export interface TradeStats {
  count: number;
  wins: number;
  losses: number;
  winRate: number;
  avgR: number;
  totalR: number;
  best: number;
  worst: number;
  /** positive = win streak, negative = loss streak */
  streak: number;
  expectancy: number;
}

export function tradeStats(trades: Trade[]): TradeStats {
  const t = chronological(trades);
  const count = t.length;
  let wins = 0;
  let losses = 0;
  let total = 0;
  let best = -Infinity;
  let worst = Infinity;
  for (const x of t) {
    total += x.r;
    if (x.r > 0) wins++;
    else if (x.r < 0) losses++;
    best = Math.max(best, x.r);
    worst = Math.min(worst, x.r);
  }
  let streak = 0;
  for (let i = t.length - 1; i >= 0; i--) {
    const r = t[i].r;
    if (r === 0) break;
    if (streak === 0) streak = r > 0 ? 1 : -1;
    else if (r > 0 && streak > 0) streak++;
    else if (r < 0 && streak < 0) streak--;
    else break;
  }
  const decided = wins + losses;
  return {
    count,
    wins,
    losses,
    winRate: decided ? wins / decided : 0,
    avgR: count ? total / count : 0,
    totalR: total,
    best: count ? best : 0,
    worst: count ? worst : 0,
    streak,
    expectancy: count ? total / count : 0,
  };
}

/** Cumulative R after each trade (starting at 0). */
export function equitySeries(trades: Trade[]): number[] {
  const out = [0];
  let c = 0;
  for (const t of chronological(trades)) {
    c += t.r;
    out.push(c);
  }
  return out;
}

export function streakLabel(s: number) {
  if (s === 0) return '—';
  return `${Math.abs(s)} ${s > 0 ? 'win' : 'loss'}${Math.abs(s) === 1 ? '' : s > 0 ? 's' : 'es'}`;
}
