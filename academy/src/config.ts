/**
 * Site-wide branding and defaults. Change the name, titles and marquee here.
 */
export interface Session {
  id: string;
  name: string;
  /** IANA time zone, e.g. "Europe/London" */
  zone: string;
  /** "HH:MM" local to `zone` */
  open: string;
  close: string;
}

export const SITE = {
  appName: 'Lucius',
  tagline: 'Education hub — the craft, taught plainly',
  /** The faint serif title over the arms on the home screen. */
  homeTitle: 'Education Hub',
  marqueeWords: 'STUDY · PATIENCE · PRECISION',
  homeZone: 'Europe/London',
  sessions: [
    { id: 'ldn', name: 'London', zone: 'Europe/London', open: '08:00', close: '16:30' },
    { id: 'ny', name: 'NY', zone: 'America/New_York', open: '09:30', close: '16:00' },
  ] as Session[],
};
