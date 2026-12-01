import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { DEFAULT_SETTINGS, type Settings } from './types';

const KEY = 'app';

/** Merge stored settings over defaults and migrate v1 fields. */
function normalise(raw: Partial<Settings> | undefined): Settings {
  const v = raw ?? {};
  const s: Settings = {
    ...DEFAULT_SETTINGS,
    ...v,
    cards: { ...DEFAULT_SETTINGS.cards, ...(v.cards ?? {}) },
    rates: { ...DEFAULT_SETTINGS.rates, ...(v.rates ?? {}) },
  };
  // v1 → v2: USD→GBP rate and the Oath on/off switch.
  if (!v.rates && typeof v.usdToGbp === 'number' && v.usdToGbp > 0) s.rates.GBP = +(1 / v.usdToGbp).toFixed(4);
  if (!v.cards && typeof v.oathEnabled === 'boolean') s.cards.oath = v.oathEnabled;
  if (!s.sessions?.length) s.sessions = DEFAULT_SETTINGS.sessions;
  if (!Object.values(s.cards).some(Boolean)) s.cards.trades = true;
  return s;
}

export async function getSettings(): Promise<Settings> {
  const row = await db.settings.get(KEY);
  return normalise(row?.value as Partial<Settings> | undefined);
}

/** True when a settings row exists but predates the v2 fields (an existing install). */
export async function hasLegacySettings(): Promise<boolean> {
  const row = await db.settings.get(KEY);
  const v = row?.value as Partial<Settings> | undefined;
  return !!v && !('onboarded' in v);
}

export async function saveSettings(patch: Partial<Settings>) {
  const cur = await getSettings();
  const { usdToGbp: _u, oathEnabled: _o, ...rest } = { ...cur, ...patch };
  void _u;
  void _o;
  await db.settings.put({ key: KEY, value: rest });
}

export function useSettings(): Settings {
  const s = useLiveQuery(getSettings, [], undefined);
  return s ?? DEFAULT_SETTINGS;
}

/** Returns undefined until loaded (useful to avoid flashes). */
export function useSettingsLoaded(): Settings | undefined {
  return useLiveQuery(getSettings, [], undefined);
}
