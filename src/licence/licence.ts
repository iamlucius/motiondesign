/**
 * Licensing (sold build only).
 *
 * Built against Lemon Squeezy's License API:
 *   POST {endpoint}/activate    license_key, instance_name   → { activated, error, license_key, instance, meta }
 *   POST {endpoint}/validate    license_key, instance_id     → { valid, error, license_key, instance, meta }
 *   POST {endpoint}/deactivate  license_key, instance_id     → { deactivated, error, ... }
 * Form-encoded, `Accept: application/json`, no API key needed.
 *
 * By default the app calls the same-origin proxy in `functions/api/licenses/`
 * (a Cloudflare Pages Function), which forwards to api.lemonsqueezy.com and
 * re-checks the store/product server-side. That sidesteps browser CORS rules.
 *
 * ⚠️ This is a client-side check: a determined, technical user could bypass it.
 * That's the accepted trade-off for a one-time-fee app with no accounts.
 *
 * Your own copy: leave VITE_LICENSING unset and the app runs fully unlocked.
 */
import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { setDemoMode, withWrites } from './guard';
import { requestPersistentStorage } from '../lib/storage';

const env = import.meta.env;
export const LICENSING = (env.VITE_LICENSING ?? '').trim().toLowerCase() === 'lemonsqueezy';
const ENDPOINT = (env.VITE_LICENSE_ENDPOINT || '/api/licenses').replace(/\/+$/, '');
const STORE_ID = (env.VITE_LS_STORE_ID ?? '').trim();
const PRODUCT_IDS = (env.VITE_LS_PRODUCT_ID ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
export const BUY_URL = (env.VITE_BUY_URL ?? '').trim();
const REVALIDATE_MS = 7 * 24 * 3600 * 1000;
const KEY = 'licence';

export interface LicenceRecord {
  key: string;
  instanceId: string;
  status: string;
  activatedAt: number;
  validatedAt: number;
  customerEmail?: string;
  customerName?: string;
  productName?: string;
  activationLimit?: number | null;
  activationUsage?: number;
}

export type LicenceMode = 'owner' | 'demo' | 'licensed';

export class LicenceError extends Error {
  constructor(
    public kind: 'invalid' | 'network',
    message: string,
  ) {
    super(message);
    this.name = 'LicenceError';
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
async function call(action: 'activate' | 'validate' | 'deactivate', params: Record<string, string>): Promise<{ status: number; json: any }> {
  let res: Response;
  try {
    res = await fetch(`${ENDPOINT}/${action}`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(params).toString(),
    });
  } catch {
    throw new LicenceError('network', 'The licence server couldn’t be reached. Check your connection and try again.');
  }
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    throw new LicenceError('network', `The licence server returned an unexpected response (${res.status}).`);
  }
  return { status: res.status, json };
}

function belongsToUs(meta: any) {
  if (STORE_ID && String(meta?.store_id ?? '') !== STORE_ID) return false;
  if (PRODUCT_IDS.length && !PRODUCT_IDS.includes(String(meta?.product_id ?? ''))) return false;
  return true;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function deviceName() {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? (/(iPhone|iPad)/.test(ua) ? 'iOS' : 'macOS') : /Android/.test(ua) ? 'Android' : /Linux/.test(ua) ? 'Linux' : 'device';
  return `${browser} on ${os} · ${new Date().toISOString().slice(0, 10)}`;
}

async function getRecord(): Promise<LicenceRecord | null> {
  const row = await db.settings.get(KEY);
  return (row?.value as LicenceRecord) ?? null;
}

async function putRecord(rec: LicenceRecord | null) {
  await withWrites(async () => {
    if (rec) await db.settings.put({ key: KEY, value: rec });
    else await db.settings.delete(KEY);
  });
}

export async function activateLicence(rawKey: string): Promise<LicenceRecord> {
  const key = rawKey.trim();
  if (!key) throw new LicenceError('invalid', 'Enter your licence key.');
  const { json } = await call('activate', { license_key: key, instance_name: deviceName() });
  if (!json?.activated) {
    const err = String(json?.error ?? '');
    const msg = /limit/i.test(err)
      ? 'This key has reached its device limit. Deactivate it on another device (Settings → Licence), then try again.'
      : /not found|invalid/i.test(err)
        ? 'That licence key wasn’t recognised. Check it against your receipt email.'
        : err || 'That licence key couldn’t be activated.';
    throw new LicenceError('invalid', msg);
  }
  if (!belongsToUs(json.meta)) {
    // Free the slot we just used on someone else's product, then refuse.
    try {
      await call('deactivate', { license_key: key, instance_id: json.instance?.id ?? '' });
    } catch {
      /* ignore */
    }
    throw new LicenceError('invalid', 'That key is for a different product.');
  }
  const now = Date.now();
  const rec: LicenceRecord = {
    key,
    instanceId: String(json.instance?.id ?? ''),
    status: String(json.license_key?.status ?? 'active'),
    activatedAt: now,
    validatedAt: now,
    customerEmail: json.meta?.customer_email ?? undefined,
    customerName: json.meta?.customer_name ?? undefined,
    productName: json.meta?.product_name ?? undefined,
    activationLimit: json.license_key?.activation_limit ?? null,
    activationUsage: json.license_key?.activation_usage ?? undefined,
  };
  await putRecord(rec);
  setDemoMode(false);
  void requestPersistentStorage();
  return rec;
}

/**
 * Re-check the licence occasionally (weekly). Offline or server trouble keeps
 * the app working; only an explicit "not valid" (e.g. refunded or disabled)
 * returns it to the demo.
 */
export async function revalidateLicence(force = false): Promise<void> {
  if (!LICENSING) return;
  const rec = await getRecord();
  if (!rec) return;
  if (!force && Date.now() - rec.validatedAt < REVALIDATE_MS) return;
  try {
    const { json } = await call('validate', { license_key: rec.key, instance_id: rec.instanceId });
    if (json?.valid === true && belongsToUs(json.meta)) {
      await putRecord({ ...rec, validatedAt: Date.now(), status: String(json.license_key?.status ?? rec.status) });
    } else if (json?.valid === false) {
      await putRecord(null);
    }
  } catch {
    /* offline — try again next time */
  }
}

/** Free this device's activation slot (e.g. before moving to a new computer). */
export async function deactivateLicence(): Promise<void> {
  const rec = await getRecord();
  if (!rec) return;
  const { json } = await call('deactivate', { license_key: rec.key, instance_id: rec.instanceId });
  if (!json?.deactivated && !/not found/i.test(String(json?.error ?? ''))) {
    throw new LicenceError('invalid', String(json?.error || 'The licence couldn’t be deactivated. Try again.'));
  }
  await putRecord(null);
}

/** Current licence state. Also keeps the demo write-guard in sync. */
export function useLicence() {
  const record = useLiveQuery(getRecord, [], undefined);
  const loaded = record !== undefined;
  const mode: LicenceMode = !LICENSING ? 'owner' : record ? 'licensed' : 'demo';
  useEffect(() => {
    setDemoMode(LICENSING && loaded && !record);
  }, [loaded, record]);
  return { enabled: LICENSING, loaded: !LICENSING || loaded, mode, record: record ?? null };
}

export function maskKey(k: string) {
  return k.length <= 8 ? '••••' : `${k.slice(0, 4)}••••${k.slice(-4)}`;
}
