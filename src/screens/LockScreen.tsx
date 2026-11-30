/**
 * Lock screen — a PRIVACY SCREEN for a local app, not real security.
 * Data in IndexedDB is not encrypted; anyone with access to this browser
 * profile can read it. If this is ever deployed online it needs proper auth.
 * See src/lib/auth.ts.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion, useAnimationControls } from 'framer-motion';
import { Monogram } from '../components/Monogram';
import { DitherFigure } from '../fx/DitherFigure';
import { hasPasscode, setPasscode, verifyPasscode } from '../lib/auth';

const ease = [0.22, 1, 0.36, 1] as const;

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [mode, setMode] = useState<'loading' | 'enter' | 'create'>('loading');
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const shake = useAnimationControls();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    hasPasscode().then((has) => setMode(has ? 'enter' : 'create'));
  }, []);

  useEffect(() => {
    if (mode !== 'loading') inputRef.current?.focus();
  }, [mode]);

  const fail = (msg: string) => {
    setError(msg);
    shake.start({ x: [0, -8, 7, -5, 3, 0], transition: { duration: 0.5 } });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    if (mode === 'create') {
      if (code.length < 4) return fail('Use at least 4 characters.');
      if (code !== confirm) return fail('The two passcodes don’t match.');
      setBusy(true);
      await setPasscode(code);
      setBusy(false);
      onUnlock();
      return;
    }
    setBusy(true);
    try {
      const ok = await verifyPasscode(code);
      if (ok) onUnlock();
      else {
        setCode('');
        fail('Incorrect passcode.');
      }
    } catch (err) {
      fail((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.main
      className="relative grid min-h-screen grid-cols-1 bg-ink lg:grid-cols-[minmax(380px,5fr)_7fr]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.9 }}
    >
      {/* Left — entry */}
      <section className="relative flex min-h-screen flex-col border-hair lg:border-r">
        <header className="flex h-14 items-center justify-between border-b border-hair px-8">
          <span className="label">Lucius</span>
          <span className="label text-faint">Private</span>
        </header>

        <div className="flex flex-1 items-center px-8 py-16 sm:px-14">
          <motion.div className="w-full max-w-[360px]" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease }}>
          <motion.form onSubmit={submit} animate={shake} className="w-full">
            <Monogram size={68} className="mb-10 text-fg" />
            <h1 className="text-[40px] font-light leading-[1] tracking-tightest text-fg">
              {mode === 'create' ? 'Set a passcode.' : 'Lucius.'}
            </h1>
            <p className="mt-3 text-[13px] leading-relaxed text-muted">
              {mode === 'create'
                ? 'First visit. Choose a passcode to keep this hub private on this machine.'
                : 'Private trading hub. Enter your passcode.'}
            </p>

            <label className="label mt-10 block" htmlFor="passcode">
              Passcode
            </label>
            <div className="relative mt-2.5">
              <KeyIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                ref={inputRef}
                id="passcode"
                type="password"
                autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="h-12 w-full rounded-[6px] border border-[#2A2A2A] bg-field pl-10 pr-3 text-[15px] tracking-[0.2em] text-fg outline-none transition-colors duration-300 placeholder:tracking-normal placeholder:text-[#555] focus:border-[#4A4A4A]"
                placeholder="••••••"
                disabled={mode === 'loading'}
              />
            </div>
            {mode === 'create' && (
              <div className="relative mt-3">
                <KeyIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="h-12 w-full rounded-[6px] border border-[#2A2A2A] bg-field pl-10 pr-3 text-[15px] tracking-[0.2em] text-fg outline-none transition-colors duration-300 placeholder:tracking-normal placeholder:text-[#555] focus:border-[#4A4A4A]"
                  placeholder="Confirm"
                  aria-label="Confirm passcode"
                />
              </div>
            )}
            <p className="mt-3 h-4 text-[12px] text-neg" role="alert">
              {error}
            </p>
            <button
              type="submit"
              disabled={busy || mode === 'loading'}
              className="mt-4 h-12 w-full rounded-[6px] bg-fg text-[14px] font-medium text-ink transition-opacity duration-300 hover:opacity-90 disabled:opacity-50"
            >
              {busy ? '…' : mode === 'create' ? 'Set & enter' : 'Enter'}
            </button>
          </motion.form>
          </motion.div>
        </div>

        <footer className="flex h-14 items-center justify-between border-t border-hair px-8 text-[11px] text-faint">
          <span>Stored locally on this device.</span>
          <span className="num">MMXXVI</span>
        </footer>
      </section>

      {/* Right — three dithered Corinthian columns */}
      <section className="relative hidden min-h-screen overflow-hidden lg:block" aria-hidden>
        <div className="absolute inset-x-0 top-14 border-t border-hair" />
        <div className="absolute inset-x-0 bottom-14 border-b border-hair" />
        <div className="absolute inset-0 grid grid-cols-3 px-[4%] pb-14 pt-24">
          {[
            { h: '100%', shaft: 540, delay: 0 },
            { h: '80%', shaft: 420, delay: 0.18 },
            { h: '64%', shaft: 320, delay: 0.32 },
          ].map((c, i) => (
            <div key={i} className="relative flex h-full items-end border-hair">
              <div className="w-full" style={{ height: c.h }}>
                <DitherFigure
                  src={[`/figures/column-${i + 1}`, '/figures/column']}
                  fallback="column"
                  column={{ shaft: c.shaft }}
                  mode="dots"
                  cell={4}
                  fit="contain"
                  align="bottom"
                  delay={c.delay}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 flex h-14 items-center justify-between px-8 text-[11px] text-faint">
          <span className="label text-faint">Festina lente</span>
          <span className="label text-faint">I · II · III</span>
        </div>
      </section>
    </motion.main>
  );
}

function KeyIcon({ className = '' }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className={className} aria-hidden>
      <circle cx="8" cy="15" r="4" />
      <path d="M11 12.2 20 3.5M16.5 7l2.5 2.5M14.5 9l2 2" strokeLinecap="round" />
    </svg>
  );
}
