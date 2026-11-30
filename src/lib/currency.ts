import type { Currency, Settings } from '../db/types';

/** Convert an amount into the display currency using the manual USD→GBP rate. */
export function convert(amount: number, from: Currency, to: Currency, usdToGbp: number): number {
  if (from === to) return amount;
  const rate = usdToGbp > 0 ? usdToGbp : 0.79;
  return from === 'USD' ? amount * rate : amount / rate;
}

export const toDisplay = (amount: number, from: Currency, s: Pick<Settings, 'currency' | 'usdToGbp'>) => convert(amount, from, s.currency, s.usdToGbp);
