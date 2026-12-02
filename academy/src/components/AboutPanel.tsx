import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useEscape } from '../lib/hooks';
import { resetProgress, useProgress } from '../lib/progress';
import { LESSONS } from '../lessons/lessons';
import { openView } from '../lib/router';
import { getMotionPref, saveMotionPref, type MotionPref } from '../lib/motionPref';

const ease = [0.22, 1, 0.36, 1] as const;

export function AboutPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEscape(onClose, open);
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-50 bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
            onClick={onClose}
          />
          <motion.aside
            className="fixed bottom-0 right-0 top-0 z-50 w-full max-w-[460px] overflow-y-auto border-l border-hair bg-[#0D0D0D]"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.7, ease }}
            role="dialog"
            aria-label="About"
          >
            <Body onClose={onClose} />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function Body({ onClose }: { onClose: () => void }) {
  const progress = useProgress();
  const [confirm, setConfirm] = useState(false);
  const [motionPref, setMotion] = useState<MotionPref>(getMotionPref());

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-hair bg-[#0D0D0D]/90 px-6 backdrop-blur">
        <span className="label text-fg">About</span>
        <button className="btn-ghost" onClick={onClose}>
          Close
        </button>
      </div>

      <Section title="The academy">
        <p className="text-[13px] leading-[1.7] text-muted">
          Eight short lessons on the ideas behind the trading hub: where liquidity rests, how to find confluence, where to enter, where you are wrong, how timeframes fit
          together, how to size risk, and how to get funded. Open a card to read it.
        </p>
      </Section>

      <Section title="Progress">
        <ul className="space-y-1">
          {LESSONS.map((l) => {
            const on = !!progress.studied[l.id];
            return (
              <li key={l.id}>
                <button
                  onClick={() => {
                    onClose();
                    window.setTimeout(() => openView(l.id), 350);
                  }}
                  className="group -mx-2 flex w-[calc(100%+16px)] items-center gap-3 rounded-[4px] px-2 py-2 text-left transition-colors duration-300 hover:bg-[#161616]"
                >
                  <span className="num w-8 text-[11px] text-faint">{l.numeral}</span>
                  <span className={`flex-1 text-[13px] ${on ? 'text-fg' : 'text-muted'} transition-colors group-hover:text-fg`}>{l.title}</span>
                  <span className={`inline-block h-1.5 w-1.5 rounded-full ${on ? 'bg-fg shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'bg-[#333]'}`} />
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center justify-between gap-4 pt-2">
          <span className="text-[12px] text-faint">Kept in this browser only.</span>
          <button
            className="btn-ghost"
            onClick={() => {
              if (!confirm) {
                setConfirm(true);
                window.setTimeout(() => setConfirm(false), 4000);
                return;
              }
              resetProgress();
              setConfirm(false);
            }}
          >
            {confirm ? 'Click again to reset' : 'Reset progress'}
          </button>
        </div>
      </Section>

      <Section title="Motion">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[13px] text-fg">Animation</span>
          <div className="inline-flex rounded-[5px] bg-field p-0.5 ring-1 ring-inset ring-[#2A2A2A]">
            {(
              [
                ['system', 'System'],
                ['reduce', 'Reduced'],
                ['full', 'Full'],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                onClick={() => {
                  setMotion(v);
                  saveMotionPref(v);
                }}
                className={`rounded-[4px] px-2.5 py-1 text-[12px] transition-colors duration-300 ${motionPref === v ? 'bg-fg text-ink' : 'text-muted hover:text-fg'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Disclaimer">
        <p className="text-[12.5px] leading-[1.7] text-muted">
          Educational only. Nothing on this site is financial advice, a recommendation, or an offer to buy or sell anything. Trading leveraged products such as forex,
          futures and CFDs carries a high risk of losing money. Prop-firm rules vary by firm and change over time; always read the current rules of the firm you use.
        </p>
      </Section>

      <div className="mt-auto px-6 py-6">
        <p className="text-[11px] text-faint">No accounts, no tracking. Everything stays on this device.</p>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-hair px-6 py-6">
      <h3 className="label mb-4">{title}</h3>
      <div className="space-y-4">{children}</div>
    </section>
  );
}
