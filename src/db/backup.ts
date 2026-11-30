import { db } from './db';
import type { Account, LedgerEntry, OathLog, OathRule, SetupDoc, Settings, StoredImage, Trade } from './types';
import { getSettings, saveSettings } from './settings';

interface ExportedImage extends Omit<StoredImage, 'blob'> {
  dataUrl: string;
}

export interface Backup {
  app: 'lucius';
  version: 1;
  exportedAt: string;
  settings: Partial<Settings>;
  trades: Trade[];
  setups: SetupDoc[];
  accounts: Account[];
  ledger: LedgerEntry[];
  oathRules: OathRule[];
  oathLogs: OathLog[];
  images: ExportedImage[];
}

const blobToDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });

const dataUrlToBlob = async (url: string) => {
  const [head, body] = url.split(',');
  const mime = /data:([^;]+)/.exec(head)?.[1] ?? 'application/octet-stream';
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
};

/** Export everything except the passcode hash. */
export async function exportBackup(): Promise<Backup> {
  const [trades, setups, accounts, ledger, oathRules, oathLogs, images, settings] = await Promise.all([
    db.trades.toArray(),
    db.setups.toArray(),
    db.accounts.toArray(),
    db.ledger.toArray(),
    db.oathRules.toArray(),
    db.oathLogs.toArray(),
    db.images.toArray(),
    getSettings(),
  ]);
  const imgs: ExportedImage[] = [];
  for (const im of images) {
    const { blob, ...rest } = im;
    imgs.push({ ...rest, dataUrl: await blobToDataUrl(blob) });
  }
  const { seeded: _s, ...publicSettings } = settings;
  void _s;
  return {
    app: 'lucius',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: publicSettings,
    trades,
    setups,
    accounts,
    ledger,
    oathRules,
    oathLogs,
    images: imgs,
  };
}

export async function downloadBackup() {
  const data = await exportBackup();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `lucius-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Replace all data with the backup. The current passcode is kept. */
export async function importBackup(json: string) {
  const data = JSON.parse(json) as Backup;
  if (data?.app !== 'lucius' || !Array.isArray(data.trades)) throw new Error('Not a LUCIUS backup file.');
  const images: StoredImage[] = [];
  for (const im of data.images ?? []) {
    const { dataUrl, ...rest } = im;
    images.push({ ...rest, blob: await dataUrlToBlob(dataUrl) });
  }
  await db.transaction('rw', [db.trades, db.setups, db.accounts, db.ledger, db.oathRules, db.oathLogs, db.images], async () => {
    await Promise.all([db.trades.clear(), db.setups.clear(), db.accounts.clear(), db.ledger.clear(), db.oathRules.clear(), db.oathLogs.clear(), db.images.clear()]);
    await db.trades.bulkPut(data.trades ?? []);
    await db.setups.bulkPut(data.setups ?? []);
    await db.accounts.bulkPut(data.accounts ?? []);
    await db.ledger.bulkPut(data.ledger ?? []);
    await db.oathRules.bulkPut(data.oathRules ?? []);
    await db.oathLogs.bulkPut(data.oathLogs ?? []);
    await db.images.bulkPut(images);
  });
  await saveSettings({ ...(data.settings ?? {}), seeded: true });
}

/** Wipe all data (keeps the passcode). */
export async function resetAll() {
  await db.transaction('rw', [db.trades, db.setups, db.accounts, db.ledger, db.oathRules, db.oathLogs, db.images], async () => {
    await Promise.all([db.trades.clear(), db.setups.clear(), db.accounts.clear(), db.ledger.clear(), db.oathRules.clear(), db.oathLogs.clear(), db.images.clear()]);
  });
  await saveSettings({ hasSampleData: false, seeded: true });
}
