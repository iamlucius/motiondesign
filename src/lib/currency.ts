import type { Currency, Settings } from '../db/types';

/** Convert using the manual rates (each = value of one unit in USD). */
export function convert(amount: number, from: Currency, to: Currency, rates: Settings['rates']): number {
  if (from === to) return amount;
  const a = rates[from] > 0 ? rates[from] : 1;
  const b = rates[to] > 0 ? rates[to] : 1;
  return (amount * a) / b;
}

export const toDisplay = (amount: number, from: Currency, s: Pick<Settings, 'currency' | 'rates'>) => convert(amount, from, s.currency, s.rates);
