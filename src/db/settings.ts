import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { DEFAULT_SETTINGS, type Settings } from './types';

const KEY = 'app';

export async function getSettings(): Promise<Settings> {
  const row = await db.settings.get(KEY);
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<Settings>) ?? {}) };
}

export async function saveSettings(patch: Partial<Settings>) {
  const cur = await getSettings();
  await db.settings.put({ key: KEY, value: { ...cur, ...patch } });
}

export function useSettings(): Settings {
  const s = useLiveQuery(getSettings, [], undefined);
  return s ?? DEFAULT_SETTINGS;
}

/** Returns undefined until loaded (useful to avoid flashes). */
export function useSettingsLoaded(): Settings | undefined {
  return useLiveQuery(getSettings, [], undefined);
}
