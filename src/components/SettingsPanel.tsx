import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { saveSettings, useSettings } from '../db/settings';
import { clearSampleData, seedSampleData } from '../db/seed';
import { downloadBackup, importBackup, resetAll } from '../db/backup';
import { db } from '../db/db';
import { ACCENTS, CURRENCIES, type CardToggles, type Currency, type Session, type Settings } from '../db/types';
import { useEscape, useImageUrl } from '../lib/hooks';
import { ZONES, zoneLabel } from '../lib/market';
import { uid } from '../lib/format';
import { isStoragePersisted, requestPersistentStorage } from '../lib/storage';
import { BUY_URL, deactivateLicence, LICENSING, LicenceError, maskKey, revalidateLicence, useLicence, type LicenceMode } from '../licence/licence';
import { LEGAL_DOCS, legalHref } from '../screens/Legal';

const ease = [0.22, 1, 0.36, 1] as const;

export function SettingsPanel({ open, onClose, licenceMode = 'owner', onUnlock }: { open: boolean; onClose: () => void; licenceMode?: LicenceMode; onUnlock?: () => void }) {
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
            aria-label="Settings"
          >
            <Body
              onClose={onClose}
              licenceMode={licenceMode}
              onUnlock={() => {
                onClose();
                onUnlock?.();
              }}
            />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function Body({ onClose, licenceMode, onUnlock }: { onClose: () => void; licenceMode: LicenceMode; onUnlock: () => void }) {
  const s = useSettings();
  const [msg, setMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(''), 3600);
  };
  const demo = licenceMode === 'demo';

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-hair bg-[#0D0D0D]/90 px-6 backdrop-blur">
        <span className="label text-fg">Settings</span>
        <button className="btn-ghost" onClick={onClose}>
          Close
        </button>
      </div>

      {LICENSING && <LicenceSection demo={demo} onUnlock={onUnlock} flash={flash} />}

      <Section title="Branding">
        <TextSetting label="Name" value={s.appName} max={24} onSave={(v) => v && saveSettings({ appName: v })} />
        <TextSetting label="Tagline" value={s.tagline} max={60} onSave={(v) => saveSettings({ tagline: v })} />
        <TextSetting label="Home title" value={s.homeTitle} max={40} onSave={(v) => saveSettings({ homeTitle: v })} />
        <TextSetting label="Marquee" value={s.marqueeWords} max={80} onSave={(v) => saveSettings({ marqueeWords: v })} hint="Words after the name, separated by ·" />
        <HomeImageSetting settings={s} flash={flash} />
      </Section>

      <Section title="Look">
        <div>
          <span className="text-[13px] text-fg">Accent</span>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {ACCENTS.map((a) => (
              <button
                key={a.hex}
                title={a.name}
                aria-label={a.name}
                aria-pressed={s.accent === a.hex}
                onClick={() => saveSettings({ accent: a.hex })}
                className={`h-7 w-7 rounded-full transition-all duration-500 ${s.accent === a.hex ? 'ring-2 ring-fg ring-offset-[3px] ring-offset-[#0D0D0D]' : 'ring-1 ring-[#2A2A2A] hover:ring-[#4A4A4A]'}`}
                style={{ background: a.hex }}
              />
            ))}
          </div>
        </div>
        <div>
          <span className="text-[13px] text-fg">Cards on the hub</span>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(['trades', 'setups', 'treasury', 'oath'] as (keyof CardToggles)[]).map((k) => {
              const on = s.cards[k];
              const onlyOne = on && Object.values(s.cards).filter(Boolean).length === 1;
              return (
                <button
                  key={k}
                  disabled={onlyOne}
                  onClick={() => saveSettings({ cards: { ...s.cards, [k]: !on } })}
                  className={`rounded-[4px] px-3 py-1.5 text-[12px] capitalize ring-1 ring-inset transition-colors duration-300 ${on ? 'bg-fg text-ink ring-fg' : 'text-muted ring-[#2A2A2A] hover:text-fg'}`}
                >
                  {k}
                </button>
              );
            })}
          </div>
        </div>
        <Row label="Motion">
          <Segmented
            value={s.motion === 'system' ? 'System' : s.motion === 'reduce' ? 'Reduced' : 'Full'}
            options={['System', 'Reduced', 'Full']}
            onChange={(v) => saveSettings({ motion: v === 'System' ? 'system' : v === 'Reduced' ? 'reduce' : 'full' })}
          />
        </Row>
      </Section>

      <Section title="Markets">
        <Row label="Your time zone">
          <select className="field max-w-[200px]" value={s.homeZone} onChange={(e) => saveSettings({ homeZone: e.target.value })}>
            {(ZONES.includes(s.homeZone) ? ZONES : [s.homeZone, ...ZONES]).map((z) => (
              <option key={z} value={z}>
                {zoneLabel(z)} — {z.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </Row>
        <SessionsEditor sessions={s.sessions} />
      </Section>

      <Section title="Money">
        <Row label="Display currency">
          <select className="field" value={s.currency} onChange={(e) => saveSettings({ currency: e.target.value as Currency })}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Row>
        <div>
          <span className="text-[13px] text-fg">Exchange rates</span>
          <p className="mt-1 text-[11.5px] text-faint">Manual rates, used to total costs and payouts entered in different currencies.</p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CURRENCIES.filter((c) => c !== 'USD').map((c) => (
              <label key={c} className="flex items-center gap-2 text-[12px] text-muted">
                <span className="num w-[52px]">1 {c} =</span>
                <input
                  className="field num w-[84px] text-right"
                  type="number"
                  step="0.0001"
                  min="0"
                  defaultValue={s.rates[c]}
                  key={`${c}-${s.rates[c]}`}
                  onBlur={(e) => {
                    const v = parseFloat(e.target.value);
                    if (v > 0 && v !== s.rates[c]) saveSettings({ rates: { ...s.rates, [c]: v } });
                  }}
                />
                <span>USD</span>
              </label>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Data">
        <div className="flex flex-wrap gap-2">
          <button
            className="btn-solid"
            onClick={async () => {
              await downloadBackup();
              await saveSettings({ lastBackupAt: Date.now() });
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
              if (!confirm('Importing replaces all current data. Continue?')) return;
              try {
                await importBackup(await f.text());
                flash('Backup imported.');
              } catch (err) {
                flash(`Import failed: ${(err as Error).message}`);
              }
            }}
          />
        </div>
        <p className="text-[11.5px] leading-relaxed text-faint">
          Backups include trades, models, treasury, oath and images.{' '}
          {s.lastBackupAt ? `Last export ${new Date(s.lastBackupAt).toLocaleDateString('en-GB')}.` : 'No export yet.'}
        </p>
        <StorageStatus />

        <ActionRow
          title="Sample data"
          detail={s.hasSampleData ? 'Sample trades and accounts are loaded.' : 'None loaded.'}
          action={
            s.hasSampleData ? (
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
            )
          }
        />
        {!demo && (
          <ActionRow
            title="Setup wizard"
            detail="Name, models, markets, money and look."
            action={
              <button
                className="btn-ghost"
                onClick={async () => {
                  onClose();
                  await saveSettings({ onboarded: false });
                }}
              >
                Run again
              </button>
            }
          />
        )}
        <ActionRow
          title="Erase everything"
          detail="Deletes all data on this device. Export first."
          action={
            <button
              className="btn-ghost"
              onClick={async () => {
                if (!confirm('Erase all trades, models, accounts, oath and images? This cannot be undone.')) return;
                await resetAll();
                location.reload();
              }}
            >
              Erase
            </button>
          }
        />
      </Section>

      <div className="mt-auto border-t border-hair px-6 py-4">
        <p className="h-4 text-[12px] text-muted">{msg}</p>
        <p className="mt-2 text-[11px] leading-relaxed text-faint">Everything is stored locally in this browser’s IndexedDB.</p>
        <p className="mt-2 flex flex-wrap gap-x-3 text-[11px] text-faint">
          {LEGAL_DOCS.map((d) => (
            <a key={d.id} href={legalHref(d.id)} target="_blank" rel="noopener" className="underline-offset-2 hover:text-muted hover:underline">
              {d.title}
            </a>
          ))}
        </p>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------- */

function LicenceSection({ demo, onUnlock, flash }: { demo: boolean; onUnlock: () => void; flash: (m: string) => void }) {
  const { record } = useLicence();
  const [confirmOff, setConfirmOff] = useState(false);
  const [busy, setBusy] = useState(false);
  if (demo || !record)
    return (
      <Section title="Licence">
        <p className="text-[13px] text-fg">Demo</p>
        <p className="text-[11.5px] leading-relaxed text-faint">You’re exploring with sample data. Unlock to keep your own journal.</p>
        <div className="flex gap-2">
          <button className="btn-solid" onClick={onUnlock}>
            Enter licence key
          </button>
          {BUY_URL && (
            <a className="btn-ghost ring-1 ring-inset ring-[#2A2A2A]" href={BUY_URL} target="_blank" rel="noopener noreferrer">
              Buy a licence ↗
            </a>
          )}
        </div>
      </Section>
    );
  return (
    <Section title="Licence">
      <Row label="Status">
        <span className="text-[12.5px] text-fg">Licensed{record.customerEmail ? ` · ${record.customerEmail}` : ''}</span>
      </Row>
      <Row label="Key">
        <span className="num text-[12.5px] text-muted">{maskKey(record.key)}</span>
      </Row>
      <Row label="Last checked">
        <span className="num text-[12.5px] text-muted">{new Date(record.validatedAt).toLocaleDateString('en-GB')}</span>
      </Row>
      <div className="flex flex-wrap gap-2">
        <button
          className="btn-ghost ring-1 ring-inset ring-[#2A2A2A]"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await revalidateLicence(true);
            setBusy(false);
            flash('Licence checked.');
          }}
        >
          Check now
        </button>
        <button
          className={`btn-ghost ${confirmOff ? 'text-fg' : ''}`}
          disabled={busy}
          onClick={async () => {
            if (!confirmOff) {
              setConfirmOff(true);
              setTimeout(() => setConfirmOff(false), 4000);
              return;
            }
            setBusy(true);
            try {
              await deactivateLicence();
              flash('Deactivated on this device.');
            } catch (e) {
              flash(e instanceof LicenceError ? e.message : 'Couldn’t deactivate. Try again.');
            } finally {
              setBusy(false);
            }
          }}
        >
          {confirmOff ? 'Deactivate this device? (data stays, read-only)' : 'Deactivate this device'}
        </button>
      </div>
    </Section>
  );
}

function TextSetting({ label, value, onSave, max, hint }: { label: string; value: string; onSave: (v: string) => void; max: number; hint?: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="pt-1.5 text-[13px] text-fg">{label}</span>
      <div className="w-[230px]">
        <input
          className="field w-full"
          defaultValue={value}
          key={value}
          maxLength={max}
          onBlur={(e) => {
            const v = e.target.value.trim();
            if (v !== value) onSave(v);
          }}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        {hint && <p className="mt-1 text-[10.5px] text-faint">{hint}</p>}
      </div>
    </div>
  );
}

/** Home-screen image: the default Creation of Adam, or your own wide image split into two halves. */
function HomeImageSetting({ settings, flash }: { settings: Settings; flash: (m: string) => void }) {
  const img = settings.homeImage;
  const custom = img.kind === 'custom' ? img : null;
  const url = useImageUrl(custom?.imageId);
  const fileRef = useRef<HTMLInputElement>(null);
  const [split, setSplit] = useState(custom?.split ?? 0.5);
  useEffect(() => {
    if (custom) setSplit(custom.split);
  }, [custom?.split]); // eslint-disable-line react-hooks/exhaustive-deps

  const upload = async (file: File) => {
    const bmp = await loadImageFile(file);
    if (!bmp) return flash('That image couldn’t be read.');
    const auto = detectSplit(bmp.img);
    const imageId = await db.images.add({ owner: 'home', name: file.name, type: file.type || 'image/png', blob: file, createdAt: Date.now() });
    if (custom) await db.images.delete(custom.imageId);
    await saveSettings({ homeImage: { kind: 'custom', imageId, split: auto, width: bmp.w, height: bmp.h } });
    flash('Home image updated.');
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-[13px] text-fg">Home image</span>
        <div className="flex gap-1.5">
          <button className="btn-ghost ring-1 ring-inset ring-[#2A2A2A]" onClick={() => fileRef.current?.click()}>
            Upload…
          </button>
          {custom && (
            <button
              className="btn-ghost"
              onClick={async () => {
                await db.images.delete(custom.imageId);
                await saveSettings({ homeImage: { kind: 'default' } });
              }}
            >
              Default
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void upload(f);
          }}
        />
      </div>
      <p className="mt-1 text-[11.5px] leading-relaxed text-faint">
        {custom ? 'Drag the line to where the two halves should part.' : 'The Creation of Adam. Upload a wide image (about 3:1) with two subjects that meet in the middle.'}
      </p>
      {custom && url && (
        <div className="mt-3">
          <div className="relative overflow-hidden rounded-[4px] bg-black" style={{ aspectRatio: `${custom.width} / ${custom.height}` }}>
            <img src={url} alt="" className="h-full w-full object-cover opacity-80 grayscale" />
            <div className="absolute inset-y-0 w-px bg-fg shadow-[0_0_8px_rgba(255,255,255,0.9)]" style={{ left: `${split * 100}%` }} />
          </div>
          <input
            type="range"
            min={0.15}
            max={0.85}
            step={0.001}
            value={split}
            onChange={(e) => setSplit(parseFloat(e.target.value))}
            onPointerUp={() => saveSettings({ homeImage: { ...custom, split } })}
            onKeyUp={() => saveSettings({ homeImage: { ...custom, split } })}
            className="mt-2 w-full accent-[#EDEDED]"
            aria-label="Split position"
          />
        </div>
      )}
    </div>
  );
}

function loadImageFile(file: File): Promise<{ img: HTMLImageElement; w: number; h: number } | null> {
  return new Promise((res) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => res({ img, w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => res(null);
    img.src = url;
  });
}

/** Find the darkest vertical band in the middle of the image — usually the gap between the two subjects. */
function detectSplit(img: HTMLImageElement): number {
  try {
    const W = 300;
    const H = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * W));
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data;
    const col = new Float32Array(W);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) col[x] += d[(y * W + x) * 4] + d[(y * W + x) * 4 + 1] + d[(y * W + x) * 4 + 2];
    const lo = Math.round(W * 0.3);
    const hi = Math.round(W * 0.7);
    const v = new Float32Array(W);
    let best = W / 2;
    let minV = Infinity;
    let maxV = 0;
    for (let x = lo; x < hi; x++) {
      for (let k = -3; k <= 3; k++) v[x] += col[Math.min(W - 1, Math.max(0, x + k))];
      if (v[x] < minV) {
        minV = v[x];
        best = x;
      }
      maxV = Math.max(maxV, v[x]);
    }
    // Centre of the darkest band (not just its first column).
    const tol = minV + (maxV - minV) * 0.04;
    let a = best;
    let b = best;
    while (a - 1 >= lo && v[a - 1] <= tol) a--;
    while (b + 1 < hi && v[b + 1] <= tol) b++;
    return (a + b) / 2 / W;
  } catch {
    return 0.5;
  }
}

function SessionsEditor({ sessions }: { sessions: Session[] }) {
  const save = (next: Session[]) => saveSettings({ sessions: next });
  const update = (id: string, patch: Partial<Session>) => save(sessions.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  return (
    <div>
      <span className="text-[13px] text-fg">Sessions</span>
      <ul className="mt-3 space-y-2">
        {sessions.map((x) => (
          <li key={x.id} className="grid grid-cols-[1fr_1.2fr_auto] items-center gap-1.5 rounded-[5px] bg-[#111] p-2">
            <input className="field py-1 text-[12px]" defaultValue={x.name} key={x.name} onBlur={(e) => e.target.value.trim() && update(x.id, { name: e.target.value.trim() })} />
            <select className="field py-1 text-[12px]" value={x.zone} onChange={(e) => update(x.id, { zone: e.target.value })}>
              {(ZONES.includes(x.zone) ? ZONES : [x.zone, ...ZONES]).map((z) => (
                <option key={z} value={z}>
                  {zoneLabel(z)}
                </option>
              ))}
            </select>
            <button className="btn-ghost px-2 py-1" onClick={() => sessions.length > 1 && save(sessions.filter((y) => y.id !== x.id))} aria-label="Remove session" disabled={sessions.length <= 1}>
              ×
            </button>
            <div className="col-span-3 flex items-center gap-1.5 text-[11.5px] text-faint">
              <input type="time" className="field num py-1 text-[12px]" value={x.open} onChange={(e) => update(x.id, { open: e.target.value })} aria-label="Opens" />
              <span>to</span>
              <input type="time" className="field num py-1 text-[12px]" value={x.close} onChange={(e) => update(x.id, { close: e.target.value })} aria-label="Closes" />
              <span>{zoneLabel(x.zone)} time, Mon–Fri</span>
            </div>
          </li>
        ))}
      </ul>
      <button
        className="mt-2 text-[12px] text-muted transition-colors hover:text-fg"
        onClick={() => save([...sessions, { id: uid(), name: 'Session', zone: 'Europe/London', open: '08:00', close: '17:00' }])}
      >
        + Add session
      </button>
    </div>
  );
}

function StorageStatus() {
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => {
    void isStoragePersisted().then(setPersisted);
  }, []);
  if (persisted === null) return null;
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-[11.5px] text-faint">
        Storage: {persisted ? 'kept permanently by the browser.' : 'best-effort — the browser may clear it if space runs low.'}
      </span>
      {!persisted && (
        <button className="btn-ghost text-[11.5px]" onClick={async () => setPersisted(await requestPersistentStorage())}>
          Ask to keep
        </button>
      )}
    </div>
  );
}

function ActionRow({ title, detail, action }: { title: string; detail: string; action: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-[13px] text-fg">{title}</p>
        <p className="text-[11.5px] text-faint">{detail}</p>
      </div>
      {action}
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
