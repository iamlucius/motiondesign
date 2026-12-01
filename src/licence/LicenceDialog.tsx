import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Monogram } from '../components/Monogram';
import { useEscape } from '../lib/hooks';
import { activateLicence, BUY_URL, LicenceError } from './licence';
import { legalHref } from '../screens/Legal';

const ease = [0.22, 1, 0.36, 1] as const;

/**
 * Enter a licence key to unlock the sold build. After activation the buyer
 * chooses to start a fresh journal (clears the sample data, then the setup
 * wizard runs) or keep exploring the sample data for now.
 */
export function LicenceDialog({
  open,
  reason,
  appName,
  onClose,
  onDone,
}: {
  open: boolean;
  reason: 'blocked' | 'manual';
  appName: string;
  onClose: () => void;
  onDone: (choice: 'fresh' | 'keep') => void;
}) {
  return <AnimatePresence>{open && <Inner reason={reason} appName={appName} onClose={onClose} onDone={onDone} />}</AnimatePresence>;
}

function Inner({ reason, appName, onClose, onDone }: { reason: 'blocked' | 'manual'; appName: string; onClose: () => void; onDone: (c: 'fresh' | 'keep') => void }) {
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<null | { email?: string }>(null);
  const input = useRef<HTMLInputElement>(null);
  useEscape(() => !busy && !done && onClose());

  useEffect(() => {
    const id = setTimeout(() => input.current?.focus(), 350);
    return () => clearTimeout(id);
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const rec = await activateLicence(key);
      setDone({ email: rec.customerEmail });
    } catch (err) {
      setError(err instanceof LicenceError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45 }}
      onClick={() => !busy && !done && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={`Unlock ${appName}`}
    >
      <motion.div
        className="relative w-full max-w-[440px] overflow-hidden rounded-[8px] bg-[#0D0D0D] px-8 pb-7 pt-8 ring-1 ring-inset ring-[#222]"
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.6, ease }}
        onClick={(e) => e.stopPropagation()}
      >
        <AnimatePresence mode="wait" initial={false}>
          {!done ? (
            <motion.form key="enter" onSubmit={submit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.4, ease }}>
              <Monogram size={44} letter={appName} className="mb-6 text-fg" />
              <h2 className="font-serif text-[34px] font-light italic leading-none text-fg">Unlock {appName}.</h2>
              <p className="mt-3 text-[13px] leading-relaxed text-muted">
                {reason === 'blocked'
                  ? 'This is the demo, with sample data only. Enter your licence key to start your own journal.'
                  : 'Enter the licence key from your receipt email. One payment, yours to keep.'}
              </p>

              <label htmlFor="licence-key" className="label mt-7 block">
                Licence key
              </label>
              <input
                ref={input}
                id="licence-key"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder="XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX"
                className="num mt-2.5 h-11 w-full rounded-[6px] border border-[#2A2A2A] bg-field px-3 text-[13px] tracking-[0.04em] text-fg outline-none transition-colors duration-300 placeholder:text-[#4A4A4A] focus:border-[#4A4A4A]"
              />
              <p className="mt-2.5 min-h-[18px] text-[12px] leading-snug text-neg" role="alert">
                {error}
              </p>
              <button
                type="submit"
                disabled={busy || !key.trim()}
                className="mt-2 h-11 w-full rounded-[6px] bg-fg text-[13.5px] font-medium text-ink transition-opacity duration-300 hover:opacity-90 disabled:opacity-40"
              >
                {busy ? 'Activating…' : 'Activate'}
              </button>

              <div className="mt-4 flex items-center justify-between text-[12px]">
                {BUY_URL ? (
                  <a href={BUY_URL} target="_blank" rel="noopener noreferrer" className="link-quiet">
                    Buy a licence ↗
                  </a>
                ) : (
                  <span />
                )}
                <button type="button" onClick={onClose} className="link-quiet" disabled={busy}>
                  Keep exploring the demo
                </button>
              </div>
              <p className="mt-6 border-t border-hair pt-4 text-[11px] leading-relaxed text-faint">
                Activating sends your key and a device name to the licence server. Your journal never leaves this browser.{' '}
                <a className="underline-offset-2 hover:text-muted hover:underline" href={legalHref('terms')} target="_blank" rel="noopener">
                  Terms
                </a>{' '}
                ·{' '}
                <a className="underline-offset-2 hover:text-muted hover:underline" href={legalHref('privacy')} target="_blank" rel="noopener">
                  Privacy
                </a>
              </p>
            </motion.form>
          ) : (
            <motion.div key="done" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }}>
              <Monogram size={44} letter={appName} className="mb-6 text-fg" />
              <h2 className="font-serif text-[34px] font-light italic leading-none text-fg">Unlocked.</h2>
              <p className="mt-3 text-[13px] leading-relaxed text-muted">
                Thank you{done.email ? ` — licensed to ${done.email}` : ''}. Your journal lives in this browser on this device; export a backup from Settings now and
                then.
              </p>
              <button
                onClick={() => onDone('fresh')}
                className="mt-7 h-11 w-full rounded-[6px] bg-fg text-[13.5px] font-medium text-ink transition-opacity duration-300 hover:opacity-90"
              >
                Start my own journal
              </button>
              <p className="mt-2 text-center text-[11px] text-faint">Clears the sample data and walks you through a short setup.</p>
              <button onClick={() => onDone('keep')} className="link-quiet mt-4 w-full text-center text-[12px]">
                Keep the sample data for now
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
