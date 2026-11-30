/**
 * Passcode handling for the lock screen.
 *
 * ⚠️  IMPORTANT — THIS IS A PRIVACY SCREEN, NOT REAL SECURITY.
 * LUCIUS is a local-only app: every byte of data sits unencrypted in this
 * browser's IndexedDB, and anyone with access to this machine/profile (or the
 * browser dev tools) can read it directly. The passcode only stops casual
 * shoulder-surfing. The hash is salted and stretched (PBKDF2-SHA256) so the
 * passcode itself isn't stored in plain text — but that's the extent of it.
 *
 * If this app is EVER deployed online, replace this with proper
 * server-side authentication (sessions, rate limiting, HTTPS, encrypted
 * storage). Do not rely on this module for anything sensitive.
 */
import { db } from '../db/db';
import type { PasscodeRecord } from '../db/types';

const ITERATIONS = 210_000;
const FALLBACK_ITERATIONS = 20_000;
const KEY = 'passcode';

const toB64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
};
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const hasSubtle = () => typeof crypto !== 'undefined' && !!crypto.subtle && typeof crypto.subtle.importKey === 'function';

async function derive(passcode: string, salt: Uint8Array<ArrayBuffer>, iterations: number, algo: PasscodeRecord['algo']): Promise<string> {
  const enc = new TextEncoder().encode(passcode.normalize('NFKC'));
  if (algo === 'PBKDF2-SHA256') {
    const key = await crypto.subtle.importKey('raw', enc, 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
    return toB64(bits);
  }
  // Fallback for non-secure contexts (e.g. opened over plain http on a LAN IP):
  // iterated salted SHA-256 in pure JS.
  let h = sha256(concat(salt, enc));
  for (let i = 1; i < iterations; i++) h = sha256(concat(h, salt));
  return toB64(h);
}

function concat(a: Uint8Array, b: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

/** Constant-time-ish string compare. */
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function hasPasscode(): Promise<boolean> {
  const row = await db.settings.get(KEY);
  return !!row?.value;
}

export async function setPasscode(passcode: string): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const algo: PasscodeRecord['algo'] = hasSubtle() ? 'PBKDF2-SHA256' : 'SHA256-iter';
  const iterations = algo === 'PBKDF2-SHA256' ? ITERATIONS : FALLBACK_ITERATIONS;
  const hash = await derive(passcode, salt, iterations, algo);
  const rec: PasscodeRecord = { salt: toB64(salt), hash, iterations, algo };
  await db.settings.put({ key: KEY, value: rec });
}

export async function verifyPasscode(passcode: string): Promise<boolean> {
  const row = await db.settings.get(KEY);
  const rec = row?.value as PasscodeRecord | undefined;
  if (!rec) return false;
  if (rec.algo === 'PBKDF2-SHA256' && !hasSubtle()) {
    throw new Error('This browser context cannot verify the passcode (open via http://localhost).');
  }
  const hash = await derive(passcode, fromB64(rec.salt), rec.iterations, rec.algo);
  return safeEqual(hash, rec.hash);
}

export async function changePasscode(current: string, next: string): Promise<boolean> {
  if (!(await verifyPasscode(current))) return false;
  await setPasscode(next);
  return true;
}

/* ----------------------------------------------------------------------------
 * Minimal SHA-256 (fallback only).
 * ------------------------------------------------------------------------- */
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be,
  0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa,
  0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85,
  0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3,
  0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f,
  0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256(msg: Uint8Array): Uint8Array<ArrayBuffer> {
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const l = msg.length;
  const withPad = ((l + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(withPad);
  buf.set(msg);
  buf[l] = 0x80;
  const bits = l * 8;
  const dv = new DataView(buf.buffer);
  dv.setUint32(withPad - 4, bits >>> 0);
  dv.setUint32(withPad - 8, Math.floor(bits / 0x100000000));
  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < withPad; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) odv.setUint32(i * 4, H[i]);
  return out;
}
