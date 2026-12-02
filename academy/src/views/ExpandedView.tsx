import { lazy, Suspense, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { FxCanvas } from '../fx/FxCanvas';
import { useEscape } from '../lib/hooks';
import type { Lesson } from '../lessons/lessons';
import type { LessonId } from '../lessons/ids';

const LessonView = lazy(() => import('./LessonView'));

const ease = [0.22, 1, 0.36, 1] as const;

/**
 * The full-screen view a card expands into (Framer shared layout: the card
 * grows to fill the screen; its animation moves to the top corner).
 */
export function ExpandedView({ card, onClose, onNavigate }: { card: Lesson; onClose: () => void; onNavigate: (id: LessonId) => void }) {
  useEscape(onClose);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller.current?.focus({ preventScroll: true });
  }, []);

  return (
    <motion.div
      layoutId={`card-${card.id}`}
      className="fixed inset-0 z-40 overflow-hidden"
      style={{ borderRadius: 0 }}
      initial={{ backgroundColor: '#1A1A1A' }}
      animate={{ backgroundColor: '#0A0A0A' }}
      exit={{ backgroundColor: '#1A1A1A' }}
      transition={{ duration: 0.8, ease }}
      role="dialog"
      aria-modal="true"
      aria-label={card.title}
    >
      <div ref={scroller} tabIndex={-1} className="absolute inset-0 overflow-y-auto overflow-x-hidden outline-none [--g:16px] md:[--g:32px]">
        {/* Top bar */}
        <div className="sticky top-0 z-30 border-b border-hair bg-ink/80 backdrop-blur-md">
          <div className="flex h-16 items-center gap-6 px-[calc(var(--g)+12px)]">
            <motion.button
              onClick={onClose}
              className="btn-ghost -ml-2.5 shrink-0 text-[13px]"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0, transition: { delay: 0.35, duration: 0.6, ease } }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
            >
              ← Hub
            </motion.button>
            <motion.span layoutId={`title-${card.id}`} className={`truncate text-[15px] font-medium text-fg ${card.bonus ? 'shimmer-text' : ''}`}>
              {card.title}
            </motion.span>
            <motion.span
              className="label hidden truncate text-faint md:inline"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: 0.45, duration: 0.6 } }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
            >
              {card.numeral} · {card.desc}
            </motion.span>
            <motion.div layoutId={`fx-${card.id}`} className="ml-auto h-12 w-[88px] shrink-0">
              <FxCanvas preset={card.preset} />
            </motion.div>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.32, duration: 0.8, ease } }}
          exit={{ opacity: 0, transition: { duration: 0.18 } }}
        >
          <Suspense fallback={<div className="h-[60vh]" />}>
            <LessonView lesson={card} onNavigate={onNavigate} />
          </Suspense>
        </motion.div>
      </div>
    </motion.div>
  );
}
