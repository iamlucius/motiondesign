import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { isReducedMotion, onMotionChange } from '../fx/engine';

/* ----------------------------------------------------------------------------
 * Escape stack — the top-most layer (lightbox > view > menu) handles Esc.
 * ------------------------------------------------------------------------- */
const escStack: { id: number; fn: () => void }[] = [];
let escId = 0;
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !escStack.length) return;
    const t = e.target as HTMLElement | null;
    // Let inputs blur first.
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) {
      t.blur();
      return;
    }
    e.preventDefault();
    escStack[escStack.length - 1].fn();
  });
}

export function useEscape(fn: () => void, active = true) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!active) return;
    const id = ++escId;
    escStack.push({ id, fn: () => ref.current() });
    return () => {
      const i = escStack.findIndex((x) => x.id === id);
      if (i >= 0) escStack.splice(i, 1);
    };
  }, [active]);
}

/* ----------------------------------------------------------------------------
 * Misc hooks
 * ------------------------------------------------------------------------- */
export function useReducedMotion(): boolean {
  const [r, setR] = useState(isReducedMotion());
  useEffect(() => {
    const off = onMotionChange(() => setR(isReducedMotion()));
    return () => {
      off();
    };
  }, []);
  return r;
}

/** Re-render every `ms` milliseconds (clock). */
export function useNow(ms = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** Object URL for a stored image id (revoked automatically). */
export function useImageUrl(id: number | undefined | null): string | null {
  const rec = useLiveQuery(() => (id ? db.images.get(id) : undefined), [id]);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!rec?.blob) {
      setUrl(null);
      return;
    }
    const u = URL.createObjectURL(rec.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [rec]);
  return url;
}

export function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const r = e.contentRect;
      setSize((s) => (Math.round(r.width) === s.width && Math.round(r.height) === s.height ? s : { width: Math.round(r.width), height: Math.round(r.height) }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

export async function storeImage(file: File | Blob, owner: string, name = 'image'): Promise<number> {
  return db.images.add({ owner, name: (file as File).name ?? name, type: file.type || 'image/png', blob: file, createdAt: Date.now() });
}

/**
 * Callback-ref size hook — keeps working when the measured element unmounts
 * and remounts (e.g. the chart swapping out for the calendar). The last known
 * size is kept while the element is gone.
 */
export function useMeasure<T extends HTMLElement>() {
  const [el, setEl] = useState<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const r = e.contentRect;
      setSize((s) => (Math.round(r.width) === s.width && Math.round(r.height) === s.height ? s : { width: Math.round(r.width), height: Math.round(r.height) }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, size] as const;
}

/** A per-viewer UI preference kept in localStorage (falls back to memory). */
export function useLocalPref<T extends string>(key: string, initial: T, allowed: readonly T[]) {
  const [v, setV] = useState<T>(() => {
    try {
      const s = localStorage.getItem(key) as T | null;
      return s && allowed.includes(s) ? s : initial;
    } catch {
      return initial;
    }
  });
  const set = (next: T) => {
    setV(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      /* private mode etc. — memory only */
    }
  };
  return [v, set] as const;
}
