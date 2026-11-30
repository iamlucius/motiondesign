const MS_DAY = 86_400_000;

/** Local calendar date as YYYY-MM-DD. */
export function isoDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const todayISO = () => isoDate(new Date());

/** Day number (days since 1970-01-01) for a YYYY-MM-DD string, timezone-free. */
export function dayNum(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, (m || 1) - 1, d || 1) / MS_DAY);
}

export function fromDayNum(n: number): Date {
  const u = new Date(n * MS_DAY);
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate());
}

export function addDays(iso: string, days: number): string {
  return isoDate(fromDayNum(dayNum(iso) + days));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "14 Oct 2026" */
export function fmtDate(iso: string): string {
  const d = fromDayNum(dayNum(iso));
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "14 Oct" */
export function fmtDateShort(iso: string): string {
  const d = fromDayNum(dayNum(iso));
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function fmtDayNum(n: number, withYear = true): string {
  const d = fromDayNum(n);
  return withYear ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function monthName(i: number) {
  return MONTHS[i];
}

export function isWeekend(iso: string) {
  const day = fromDayNum(dayNum(iso)).getDay();
  return day === 0 || day === 6;
}
