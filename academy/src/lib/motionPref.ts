import { setMotionPref } from '../fx/engine';

export type MotionPref = 'system' | 'reduce' | 'full';
const KEY = 'lucius-academy:motion';

export function getMotionPref(): MotionPref {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'system' || v === 'reduce' || v === 'full') return v;
  } catch {
    /* ignore */
  }
  return 'system';
}

export function saveMotionPref(p: MotionPref) {
  try {
    localStorage.setItem(KEY, p);
  } catch {
    /* memory only */
  }
  setMotionPref(p);
}
