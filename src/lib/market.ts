/**
 * Market session status in UK time.
 *   London: 08:00–16:30 Europe/London (Mon–Fri)
 *   New York: 09:30–16:00 America/New_York (Mon–Fri) — computed in NY time so
 *   the US/UK daylight-saving mismatch weeks are handled correctly.
 */

function partsIn(tz: string, d: Date) {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  const hour = Number(p.hour) % 24;
  return { weekday: p.weekday as string, minutes: hour * 60 + Number(p.minute) };
}

const isWeekday = (wd: string) => !['Sat', 'Sun'].includes(wd);

export function sessionStatus(now = new Date()) {
  const ldn = partsIn('Europe/London', now);
  const ny = partsIn('America/New_York', now);
  const londonOpen = isWeekday(ldn.weekday) && ldn.minutes >= 8 * 60 && ldn.minutes < 16 * 60 + 30;
  const nyOpen = isWeekday(ny.weekday) && ny.minutes >= 9 * 60 + 30 && ny.minutes < 16 * 60;
  let label: string;
  if (londonOpen && nyOpen) label = 'London · NY · Open';
  else if (londonOpen) label = 'London · Open';
  else if (nyOpen) label = 'NY · Open';
  else label = 'Markets closed';
  return { londonOpen, nyOpen, label };
}

/** "Monday 30 November 2026" and "19:14" in UK time. */
export function ukDateTime(now = new Date()) {
  const date = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  return { date, time };
}
