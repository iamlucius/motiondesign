import type { Session } from '../db/types';

/**
 * Market session status. Each session is defined in its own time zone
 * (e.g. London 08:00–16:30 Europe/London, NY 09:30–16:00 America/New_York),
 * so daylight-saving mismatches between zones are handled correctly.
 */

function partsIn(tz: string, d: Date) {
  try {
    const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
    const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
    return { weekday: p.weekday as string, minutes: (Number(p.hour) % 24) * 60 + Number(p.minute) };
  } catch {
    return { weekday: 'Mon', minutes: d.getHours() * 60 + d.getMinutes() };
  }
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
const weekday = (wd: string) => !['Sat', 'Sun'].includes(wd);

export function isSessionOpen(s: Session, now = new Date()) {
  const { weekday: wd, minutes } = partsIn(s.zone, now);
  if (!weekday(wd)) return false;
  const o = toMin(s.open);
  const c = toMin(s.close);
  // Overnight sessions (close before open) wrap past midnight.
  return c > o ? minutes >= o && minutes < c : minutes >= o || minutes < c;
}

export function sessionStatus(sessions: Session[], now = new Date()) {
  const open = sessions.filter((s) => isSessionOpen(s, now));
  return { anyOpen: open.length > 0, label: open.length ? `${open.map((s) => s.name).join(' · ')} · Open` : 'Markets closed' };
}

/** Short label for a time zone: "UK" for London, otherwise the city. */
export function zoneLabel(zone: string) {
  if (zone === 'Europe/London') return 'UK';
  return zone.split('/').pop()!.replace(/_/g, ' ');
}

/** "Monday 30 November 2026" and "19:14" in the given zone. */
export function zoneDateTime(zone: string, now = new Date()) {
  const safe = (opts: Intl.DateTimeFormatOptions) => {
    try {
      return new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...opts }).format(now);
    } catch {
      return new Intl.DateTimeFormat('en-GB', opts).format(now);
    }
  };
  return {
    date: safe({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    time: safe({ hour: '2-digit', minute: '2-digit', hour12: false }),
  };
}

/** A short list of common zones for the settings and the setup wizard. */
export const ZONES = [
  'Europe/London',
  'Europe/Dublin',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Zurich',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Sao_Paulo',
  'Africa/Johannesburg',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Hong_Kong',
  'Asia/Tokyo',
  'Australia/Sydney',
];

/** Preset sessions the wizard offers. */
export const SESSION_PRESETS: Session[] = [
  { id: 'ldn', name: 'London', zone: 'Europe/London', open: '08:00', close: '16:30' },
  { id: 'ny', name: 'NY', zone: 'America/New_York', open: '09:30', close: '16:00' },
  { id: 'fra', name: 'Frankfurt', zone: 'Europe/Berlin', open: '09:00', close: '17:30' },
  { id: 'tyo', name: 'Tokyo', zone: 'Asia/Tokyo', open: '09:00', close: '15:00' },
  { id: 'syd', name: 'Sydney', zone: 'Australia/Sydney', open: '10:00', close: '16:00' },
  { id: 'hk', name: 'Hong Kong', zone: 'Asia/Hong_Kong', open: '09:30', close: '16:00' },
];
