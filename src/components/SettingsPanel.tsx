import { useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { saveSettings, useSettings } from '../db/settings';
import { clearSampleData, seedSampleData } from '../db/seed';
import { downloadBackup, importBackup, resetAll } from '../db/backup';
import { changePasscode } from '../lib/auth';
import { useEscape } from '../lib/hooks';

const ease = [0.22, 1, 0.36, 1] as const;

export function SettingsPanel({ open, onClose, onLock }: { open: boolean; onClose: () => void; onLock: () => void }) {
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
            className="fixed bottom-0 right-0 top-0 z-50 w-full max-w-[420px] overflow-y-auto border-l border-hair bg-[#0D0D0D]"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.7, ease }}
            role="dialog"
            aria-label="Settings"
          >
            <Body onClose={onClose} onLock={onLock} />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function Body({ onClose, onLock }: { onClose: () => void; onLock: () => void }) {
  const s = useSettings();
  const [msg, setMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(''), 3200);
  };

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex h-14 items-center justify-between border-b border-hair px-6">
        <span className="label text-fg">Settings</span>
        <button className="btn-ghost" onClick={onClose}>
          Close
        </button>
      </div>

      <Section title="Privacy">
        <Row label="Auto-lock">
          <select className="field" value={s.autoLockMinutes} onChange={(e) => saveSettings({ autoLockMinutes: Number(e.target.value) })}>
            {[2, 5, 10, 15, 30, 60, 0].map((m) => (
              <option key={m} value={m}>
                {m === 0 ? 'Never' : `After ${m} min idle`}
              </option>
            ))}
          </select>
        </Row>
        <PasscodeChange flash={flash} />
        <button className="btn-ghost -ml-2.5 mt-1" onClick={onLock}>
          Lock now
        </button>
      </Section>

      <Section title="Treasury">
        <Row label="Display currency">
          <Segmented value={s.currency} options={['GBP', 'USD']} onChange={(v) => saveSettings({ currency: v as 'GBP' | 'USD' })} />
        </Row>
        <Row label="1 USD =">
          <div className="flex items-center gap-2">
            <input
              className="field w-24 text-right num"
              type="number"
              step="0.0001"
              min="0"
              defaultValue={s.usdToGbp}
              key={s.usdToGbp}
              onBlur={(e) => {
                const v = parseFloat(e.target.value);
                if (v > 0) saveSettings({ usdToGbp: v });
              }}
            />
            <span className="text-[12px] text-muted">GBP</span>
          </div>
        </Row>
      </Section>

      <Section title="Hub">
        <Row label="Oath card">
          <Segmented value={s.oathEnabled ? 'On' : 'Off'} options={['Off', 'On']} onChange={(v) => saveSettings({ oathEnabled: v === 'On' })} />
        </Row>
        <Row label="Motion">
          <Segmented
            value={s.motion === 'system' ? 'System' : s.motion === 'reduce' ? 'Reduced' : 'Full'}
            options={['System', 'Reduced', 'Full']}
            onChange={(v) => saveSettings({ motion: v === 'System' ? 'system' : v === 'Reduced' ? 'reduce' : 'full' })}
          />
        </Row>
      </Section>

      <Section title="Data">
        <div className="flex flex-wrap gap-2">
          <button
            className="btn-solid"
            onClick={async () => {
              await downloadBackup();
              flash('Backup exported.');
            }}
          >
            Export JSON
          </button>
          <button className="btn-ghost ring-1 ring-inset ring-[#2A2A2A]" onClick={() => fileRef.current?.click()}>
            Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              if (!confirm('Importing replaces all current data (your passcode is kept). Continue?')) return;
              try {
                await importBackup(await f.text());
                flash('Backup imported.');
              } catch (err) {
                flash(`Import failed: ${(err as Error).message}`);
              }
            }}
          />
        </div>
        <p className="mt-3 text-[11.5px] leading-relaxed text-faint">
          Backups include trades, setups, treasury, oath and images. The passcode is never exported.
        </p>

        <div className="mt-6 flex items-center justify-between">
          <div>
            <p className="text-[13px] text-fg">Sample data</p>
            <p className="text-[11.5px] text-faint">{s.hasSampleData ? 'Sample trades and accounts are loaded.' : 'None loaded.'}</p>
          </div>
          {s.hasSampleData ? (
            <button
              className="btn-ghost ring-1 ring-inset ring-[#2A2A2A]"
              onClick={async () => {
                await clearSampleData();
                flash('Sample data cleared.');
              }}
            >
              Clear
            </button>
          ) : (
            <button
              className="btn-ghost"
              onClick={async () => {
                await seedSampleData();
                flash('Sample data loaded.');
              }}
            >
              Load
            </button>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between">
          <div>
            <p className="text-[13px] text-fg">Erase everything</p>
            <p className="text-[11.5px] text-faint">Deletes all data on this device. Export first.</p>
          </div>
          <button
            className="btn-ghost"
            onClick={async () => {
              if (!confirm('Erase all trades, setups, accounts, oath and images? This cannot be undone.')) return;
              await resetAll();
              location.reload();
            }}
          >
            Erase
          </button>
        </div>
      </Section>

      <div className="mt-auto border-t border-hair px-6 py-4">
        <p className="h-4 text-[12px] text-muted">{msg}</p>
        <p className="mt-2 text-[11px] leading-relaxed text-faint">
          Privacy screen only — data is stored unencrypted in this browser’s IndexedDB. Not for deployment online without real authentication.
        </p>
      </div>
    </div>
  );
}

function PasscodeChange({ flash }: { flash: (m: string) => void }) {
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [conf, setConf] = useState('');
  const [err, setErr] = useState('');
  if (!open)
    return (
      <Row label="Passcode">
        <button className="btn-ghost ring-1 ring-inset ring-[#2A2A2A]" onClick={() => setOpen(true)}>
          Change…
        </button>
      </Row>
    );
  return (
    <form
      className="mt-1 space-y-2 rounded-[6px] bg-[#141414] p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setErr('');
        if (next.length < 4) return setErr('Use at least 4 characters.');
        if (next !== conf) return setErr('New passcodes don’t match.');
        const ok = await changePasscode(cur, next);
        if (!ok) return setErr('Current passcode is incorrect.');
        setOpen(false);
        setCur('');
        setNext('');
        setConf('');
        flash('Passcode changed.');
      }}
    >
      <input className="field w-full" type="password" placeholder="Current passcode" value={cur} onChange={(e) => setCur(e.target.value)} autoFocus />
      <input className="field w-full" type="password" placeholder="New passcode" value={next} onChange={(e) => setNext(e.target.value)} />
      <input className="field w-full" type="password" placeholder="Confirm new passcode" value={conf} onChange={(e) => setConf(e.target.value)} />
      <p className="h-4 text-[11.5px] text-neg">{err}</p>
      <div className="flex gap-2">
        <button className="btn-solid" type="submit">
          Save
        </button>
        <button className="btn-ghost" type="button" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-hair px-6 py-6">
      <h3 className="label mb-4">{title}</h3>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-[13px] text-fg">{label}</span>
      {children}
    </div>
  );
}

export function Segmented({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex rounded-[5px] bg-field p-0.5 ring-1 ring-inset ring-[#2A2A2A]">
      {options.map((o) => (
        <button
          key={o}
          onClick={() => onChange(o)}
          className={`rounded-[4px] px-2.5 py-1 text-[12px] transition-colors duration-300 ${value === o ? 'bg-fg text-ink' : 'text-muted hover:text-fg'}`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}
