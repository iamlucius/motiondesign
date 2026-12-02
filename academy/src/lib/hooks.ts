import { useEffect, useRef, useState } from 'react';
import { isReducedMotion, onMotionChange } from '../fx/engine';

/* ----------------------------------------------------------------------------
 * Escape stack — the top-most layer (view > menu) handles Esc.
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
