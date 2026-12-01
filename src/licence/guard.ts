/**
 * Demo-mode write guard.
 *
 * In the sold build, an unlicensed visitor can explore the app with sample
 * data but can't save anything. Rather than sprinkling checks through every
 * form, a Dexie middleware (see src/db/db.ts) rejects writes to the journal
 * tables while `demo` is on, and fires an event the app turns into the
 * "unlock" dialog. Settings (preferences) stay writable.
 */

let demo = false;
let bypass = 0;
const listeners = new Set<() => void>();

export class DemoReadOnlyError extends Error {
  constructor() {
    super('This is the demo. Enter a licence key to start your own journal.');
    this.name = 'DemoReadOnlyError';
  }
}

export function setDemoMode(on: boolean) {
  demo = on;
}

export function isDemoMode() {
  return demo;
}

/** Run trusted internal writes (seeding sample data, clearing it after activation). */
export async function withWrites<T>(fn: () => Promise<T>): Promise<T> {
  bypass++;
  try {
    return await fn();
  } finally {
    bypass--;
  }
}

export function writesBlocked(table: string) {
  return demo && bypass === 0 && table !== 'settings';
}

export function notifyBlocked() {
  listeners.forEach((l) => l());
}

export function onBlocked(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** True for a (possibly wrapped) demo rejection — used to silence console noise. */
export function isDemoError(e: unknown): boolean {
  let cur = e as { name?: string; inner?: unknown } | undefined;
  for (let i = 0; i < 4 && cur; i++) {
    if (cur.name === 'DemoReadOnlyError') return true;
    cur = cur.inner as typeof cur;
  }
  return false;
}
