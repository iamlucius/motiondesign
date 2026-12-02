import { useSyncExternalStore } from 'react';
import type { LessonId } from '../lessons/ids';

/**
 * Study progress, kept in this browser's localStorage: which lessons are
 * marked studied, and which checklist items are ticked. Falls back to memory
 * (private mode, blocked storage) so the site always works.
 */
interface Progress {
  studied: Partial<Record<LessonId, number>>; // timestamp
  checks: Record<string, boolean>; // `${lesson}:${index}`
}

const KEY = 'lucius-academy:progress:v1';
let state: Progress = load();
const listeners = new Set<() => void>();

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw) as Partial<Progress>;
      return { studied: v.studied ?? {}, checks: v.checks ?? {} };
    }
  } catch {
    /* ignore */
  }
  return { studied: {}, checks: {} };
}

function commit(next: Progress) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* memory only */
  }
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  // Keep tabs in sync.
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    state = load();
    listeners.forEach((l) => l());
  });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

export function setStudied(id: LessonId, on: boolean) {
  const studied = { ...state.studied };
  if (on) studied[id] = Date.now();
  else delete studied[id];
  commit({ ...state, studied });
}

export function toggleCheck(id: LessonId, index: number) {
  const k = `${id}:${index}`;
  commit({ ...state, checks: { ...state.checks, [k]: !state.checks[k] } });
}

export function resetProgress() {
  commit({ studied: {}, checks: {} });
}
