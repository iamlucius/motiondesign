import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useReducedMotion } from '../lib/hooks';

const ease = [0.22, 1, 0.36, 1] as const;

/**
 * Smoothly animates its height to fit its content (e.g. when the chart is
 * swapped for a taller calendar). Overflow is clipped only while animating,
 * so glows and hover lifts aren't cut off at rest.
 */
export function AutoHeight({ children, className = '', duration = 0.7 }: { children: ReactNode; className?: string; duration?: number }) {
  const inner = useRef<HTMLDivElement>(null);
  const [h, setH] = useState<number | 'auto'>('auto');
  const [animating, setAnimating] = useState(false);
  // The first measurement is applied instantly: animating from 'auto' makes Framer
  // measure the current height visually, which is wrong while a parent is mid
  // scale-animation (e.g. a card expanding into its view). Only later changes animate.
  const [settled, setSettled] = useState(false);
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    let first = true;
    const ro = new ResizeObserver(() => {
      setH(el.offsetHeight);
      if (first) {
        first = false;
        requestAnimationFrame(() => requestAnimationFrame(() => setSettled(true)));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <motion.div
      className={className}
      style={{ overflow: animating ? 'hidden' : 'visible' }}
      initial={false}
      animate={{ height: h }}
      transition={reduced || !settled ? { duration: 0 } : { duration, ease }}
      onAnimationStart={() => setAnimating(true)}
      onAnimationComplete={() => setAnimating(false)}
    >
      <div ref={inner}>{children}</div>
    </motion.div>
  );
}
