import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { db } from '../db/db';
import { saveSettings } from '../db/settings';
import { blankSetup, clearSampleData, newSetupId } from '../db/seed';
import { useSetups } from '../db/setups';
import { ACCENTS, CURRENCIES, CURRENCY_SYMBOL, type CardToggles, type Currency, type Session, type SetupDirection, type Settings } from '../db/types';
import { SESSION_PRESETS, ZONES, zoneLabel } from '../lib/market';
import { Monogram } from '../components/Monogram';

const ease = [0.22, 1, 0.36, 1] as const;
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

interface ModelDraft {
  id: string;
  name: string;
  subtitle: string;
  direction: SetupDirection;
}

/**
 * First-run setup: name, models, markets, money, look, then go. Runs once on a
 * fresh install (and after a licence is activated). "Run setup again" lives in
 * Settings → Data.
 */
export function SetupWizard({ settings, onFinish }: { settings: Settings; onFinish: () => void }) {
  const setups = useSetups();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [busy, setBusy] = useState(false);

  const [appName, setAppName] = useState(settings.appName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [models, setModels] = useState<ModelDraft[] | null>(null);
  const [homeZone, setHomeZone] = useState(settings.homeZone);
  const [sessions, setSessions] = useState<Session[]>(settings.sessions);
  const [currency, setCurrency] = useState<Currency>(settings.currency);
  const [accent, setAccent] = useState(settings.accent);
  const [cards, setCards] = useState<CardToggles>(settings.cards);
  const [keepSample, setKeepSample] = useState(false);

  useEffect(() => {
    if (setups && !models) setModels(setups.map((s) => ({ id: s.id, name: s.name, subtitle: s.subtitle, direction: s.direction })));
  }, [setups, models]);

  const steps = ['Name', 'Models', 'Markets', 'Money', 'Look', 'Begin'];
  const last = steps.length - 1;
  const validModels = (models ?? []).filter((m) => m.name.trim());
  const canNext = step === 0 ? appName.trim().length > 0 : step === 1 ? validModels.length > 0 : step === 2 ? sessions.length > 0 : true;

  const go = (k: number) => {
    setDir(k);
    setStep((s) => Math.max(0, Math.min(last, s + k)));
  };

  const finish = async () => {
    if (busy) return;
    setBusy(true);
    // Models: update / add / remove to match the draft.
    const keep = validModels;
    await db.transaction('rw', db.setups, async () => {
      const existing = await db.setups.toArray();
      for (const e of existing) if (!keep.some((m) => m.id === e.id)) await db.setups.delete(e.id);
      for (const [i, m] of keep.entries()) {
        const cur = existing.find((e) => e.id === m.id);
        if (cur) await db.setups.update(m.id, { name: m.name.trim(), subtitle: m.subtitle.trim(), direction: m.direction, order: i });
        else await db.setups.put(blankSetup(m.id, { name: m.name.trim(), subtitle: m.subtitle.trim(), direction: m.direction, order: i }));
      }
    });
    if (settings.hasSampleData && !keepSample) await clearSampleData();
    await saveSettings({ appName: appName.trim(), tagline: tagline.trim(), homeZone, sessions, currency, accent, cards, onboarded: true });
    setBusy(false);
    onFinish();
  };

  const skip = async () => {
    await saveSettings({ onboarded: true });
    onFinish();
  };

  return (
    <motion.div
      className="fixed inset-0 z-[55] overflow-y-auto bg-ink"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.5 } }}
      transition={{ duration: 0.7 }}
      role="dialog"
      aria-modal="true"
      aria-label="Set up your hub"
      style={{ ['--accent-rgb' as string]: hexToRgb(accent) }}
    >
      <div className="mx-auto flex min-h-full max-w-[680px] flex-col px-6 py-10 sm:px-10">
        {/* Progress */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Monogram size={22} letter={appName || 'L'} className="text-fg" />
            <span className="label text-fg">Setup</span>
          </div>
          <button onClick={skip} className="btn-ghost text-[11.5px]">
            Skip for now
          </button>
        </div>
        <div className="mt-8 flex gap-1.5">
          {steps.map((s, i) => (
            <div key={s} className="flex-1">
              <div className="h-px w-full overflow-hidden bg-[#1F1F1F]">
                <motion.div className="h-full bg-fg" initial={false} animate={{ width: i <= step ? '100%' : '0%' }} transition={{ duration: 0.6, ease }} />
              </div>
              <span className={`label mt-2 block text-[9px] transition-colors duration-500 ${i === step ? 'text-fg' : 'text-faint'}`}>
                {ROMAN[i]} · {s}
              </span>
            </div>
          ))}
        </div>

        {/* Step */}
        <div className="relative flex-1 pt-14">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.div
              key={step}
              initial={{ opacity: 0, x: dir * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -24, transition: { duration: 0.25, ease } }}
              transition={{ duration: 0.55, ease }}
            >
              {step === 0 && (
                <Step title="Name your hub." lead="It appears on the hub, the monogram and the scrolling marquee.">
                  <Field label="Name">
                    <input className="field h-11 w-full text-[15px]" value={appName} maxLength={24} onChange={(e) => setAppName(e.target.value)} autoFocus />
                  </Field>
                  <Field label="Tagline">
                    <input className="field h-11 w-full" value={tagline} maxLength={60} onChange={(e) => setTagline(e.target.value)} />
                  </Field>
                  <div className="mt-10 rounded-[6px] bg-[#0E0E0E] px-6 py-7 ring-1 ring-inset ring-[#1A1A1A]">
                    <p className="font-serif font-light italic leading-[0.85] text-fg" style={{ fontSize: 'clamp(52px, 9vw, 88px)' }}>
                      {appName.trim() || 'Lucius'}.
                    </p>
                    <div className="mt-4 flex items-center gap-3">
                      <span className="h-px w-8 bg-[#3A3A3A]" />
                      <p className="text-[12.5px] text-muted">{tagline}</p>
                    </div>
                  </div>
                </Step>
              )}

              {step === 1 && (
                <Step title="Your models." lead="The setups you trade. Every trade is tagged with one, and each gets its own page of rules and live stats.">
                  <ul className="space-y-3">
                    <AnimatePresence initial={false}>
                      {(models ?? []).map((m, i) => (
                        <motion.li
                          key={m.id}
                          layout
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.4, ease }}
                          className="rounded-[6px] bg-[#0E0E0E] p-4 ring-1 ring-inset ring-[#1A1A1A]"
                        >
                          <div className="flex items-center gap-3">
                            <span className="label w-6 text-faint">{ROMAN[i] ?? i + 1}</span>
                            <input
                              className="field h-10 min-w-0 flex-1 text-[14px]"
                              placeholder="Model name, e.g. Breaker retest"
                              value={m.name}
                              onChange={(e) => setModels((ms) => ms!.map((x) => (x.id === m.id ? { ...x, name: e.target.value } : x)))}
                            />
                            {(models ?? []).length > 1 && (
                              <button onClick={() => setModels((ms) => ms!.filter((x) => x.id !== m.id))} className="btn-ghost text-[12px]" aria-label="Remove model">
                                ×
                              </button>
                            )}
                          </div>
                          <div className="mt-2.5 flex flex-wrap items-center gap-3 pl-9">
                            <input
                              className="field h-9 min-w-[180px] flex-1 text-[12.5px]"
                              placeholder="Long name (optional)"
                              value={m.subtitle}
                              onChange={(e) => setModels((ms) => ms!.map((x) => (x.id === m.id ? { ...x, subtitle: e.target.value } : x)))}
                            />
                            <Pills
                              value={m.direction}
                              options={[
                                ['out', 'In → out'],
                                ['in', 'Out → in'],
                                ['none', 'No arrow'],
                              ]}
                              onChange={(v) => setModels((ms) => ms!.map((x) => (x.id === m.id ? { ...x, direction: v as SetupDirection } : x)))}
                            />
                          </div>
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                  <button
                    onClick={() => setModels((ms) => [...(ms ?? []), { id: newSetupId(), name: '', subtitle: '', direction: 'none'}])}
                    className="mt-4 text-[13px] text-muted transition-colors hover:text-fg"
                  >
                    + Add a model
                  </button>
                </Step>
              )}

              {step === 2 && (
                <Step title="Your markets." lead="The hub shows which sessions are open right now, and the time where you are.">
                  <Field label="Your time zone">
                    <select className="field h-11 w-full" value={homeZone} onChange={(e) => setHomeZone(e.target.value)}>
                      {ZONES.map((z) => (
                        <option key={z} value={z}>
                          {zoneLabel(z)} — {z.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Sessions to watch">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {mergeSessions(SESSION_PRESETS, settings.sessions).map((p) => {
                        const on = sessions.some((s) => s.id === p.id);
                        return (
                          <button
                            key={p.id}
                            onClick={() => setSessions((ss) => (on ? ss.filter((s) => s.id !== p.id) : [...ss, p]))}
                            className={`flex items-center justify-between rounded-[6px] px-4 py-3 text-left ring-1 ring-inset transition-all duration-500 ${
                              on ? 'bg-[#141414] ring-[#3A3A3A]' : 'ring-[#1C1C1C] hover:ring-[#2A2A2A]'
                            }`}
                          >
                            <span>
                              <span className={`block text-[14px] ${on ? 'text-fg' : 'text-muted'}`}>{p.name}</span>
                              <span className="num text-[11px] text-faint">
                                {p.open}–{p.close} {zoneLabel(p.zone)}
                              </span>
                            </span>
                            <Check on={on} />
                          </button>
                        );
                      })}
                    </div>
                  </Field>
                </Step>
              )}

              {step === 3 && (
                <Step title="Your money." lead="Treasury totals are shown in this currency. Each cost or payout can be entered in any currency; exchange rates are set in Settings.">
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {CURRENCIES.map((c) => (
                      <button
                        key={c}
                        onClick={() => setCurrency(c)}
                        className={`rounded-[6px] py-4 text-center ring-1 ring-inset transition-all duration-500 ${currency === c ? 'bg-fg text-ink ring-fg' : 'text-muted ring-[#1C1C1C] hover:text-fg hover:ring-[#2A2A2A]'}`}
                      >
                        <span className="block font-serif text-[22px] italic leading-none">{CURRENCY_SYMBOL[c].trim()}</span>
                        <span className="label mt-1.5 block text-[9px]" style={{ color: 'inherit' }}>
                          {c}
                        </span>
                      </button>
                    ))}
                  </div>
                </Step>
              )}

              {step === 4 && (
                <Step title="Your look." lead="One accent colour for the counters, plus the cards you want on the hub.">
                  <Field label="Accent">
                    <div className="flex flex-wrap gap-3">
                      {ACCENTS.map((a) => (
                        <button key={a.hex} onClick={() => setAccent(a.hex)} className="group flex flex-col items-center gap-2" aria-label={a.name} aria-pressed={accent === a.hex}>
                          <span
                            className={`h-11 w-11 rounded-full transition-all duration-500 ${accent === a.hex ? 'ring-2 ring-fg ring-offset-4 ring-offset-ink' : 'ring-1 ring-[#2A2A2A] group-hover:ring-[#4A4A4A]'}`}
                            style={{ background: a.hex }}
                          />
                          <span className={`text-[11px] ${accent === a.hex ? 'text-fg' : 'text-faint'}`}>{a.name}</span>
                        </button>
                      ))}
                    </div>
                    <p className="num mt-5 font-extralight leading-none tracking-tightest text-accent" style={{ fontSize: 48 }}>
                      +26.1R
                    </p>
                  </Field>
                  <Field label="Cards">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {(['trades', 'setups', 'treasury', 'oath'] as (keyof CardToggles)[]).map((k) => {
                        const on = cards[k];
                        const onlyOne = on && Object.values(cards).filter(Boolean).length === 1;
                        return (
                          <button
                            key={k}
                            disabled={onlyOne}
                            onClick={() => setCards((c) => ({ ...c, [k]: !c[k] }))}
                            className={`flex items-center justify-between rounded-[6px] px-3.5 py-3 text-[13px] capitalize ring-1 ring-inset transition-all duration-500 ${
                              on ? 'bg-[#141414] text-fg ring-[#3A3A3A]' : 'text-muted ring-[#1C1C1C] hover:ring-[#2A2A2A]'
                            }`}
                          >
                            {k}
                            <Check on={on} />
                          </button>
                        );
                      })}
                    </div>
                  </Field>
                </Step>
              )}

              {step === 5 && (
                <Step title="Ready." lead="Everything is stored in this browser, on this device. Export a backup from Settings now and then.">
                  <dl className="grid grid-cols-2 gap-x-8 gap-y-5 rounded-[6px] bg-[#0E0E0E] p-6 ring-1 ring-inset ring-[#1A1A1A]">
                    <Summary label="Name" value={appName.trim()} />
                    <Summary label="Models" value={validModels.map((m) => m.name.trim()).join(', ')} />
                    <Summary label="Time zone" value={zoneLabel(homeZone)} />
                    <Summary label="Sessions" value={sessions.map((s) => s.name).join(', ')} />
                    <Summary label="Currency" value={currency} />
                    <Summary
                      label="Cards"
                      value={(Object.keys(cards) as (keyof CardToggles)[])
                        .filter((k) => cards[k])
                        .map((k) => k[0].toUpperCase() + k.slice(1))
                        .join(', ')}
                    />
                  </dl>
                  {settings.hasSampleData && (
                    <div className="mt-6">
                      <Pills
                        value={keepSample ? 'keep' : 'clear'}
                        options={[
                          ['clear', 'Start with an empty journal'],
                          ['keep', 'Keep the sample data'],
                        ]}
                        onChange={(v) => setKeepSample(v === 'keep')}
                      />
                    </div>
                  )}
                </Step>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Nav */}
        <div className="mt-12 flex items-center justify-between border-t border-hair pt-6">
          <button onClick={() => go(-1)} className={`btn-ghost transition-opacity duration-500 ${step === 0 ? 'pointer-events-none opacity-0' : ''}`}>
            ← Back
          </button>
          {step < last ? (
            <button onClick={() => go(1)} disabled={!canNext} className="btn-solid px-5 py-2 text-[13px]">
              Continue
            </button>
          ) : (
            <button onClick={finish} disabled={busy} className="btn-solid px-5 py-2 text-[13px]">
              {busy ? 'Setting up…' : `Enter ${appName.trim() || 'the hub'}`}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function mergeSessions(presets: Session[], current: Session[]) {
  const out = [...presets];
  for (const s of current) if (!out.some((p) => p.id === s.id)) out.push(s);
  return out;
}

export function hexToRgb(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return '169 180 208';
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

function Step({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="font-serif font-light italic leading-none text-fg" style={{ fontSize: 'clamp(40px, 6vw, 60px)' }}>
        {title}
      </h2>
      <p className="mt-4 max-w-[520px] text-[13.5px] leading-relaxed text-muted">{lead}</p>
      <div className="mt-10 space-y-7">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <span className="label mb-2.5 block">{label}</span>
      {children}
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="label text-[9.5px]">{label}</dt>
      <dd className="mt-1.5 truncate text-[14px] text-fg">{value || '—'}</dd>
    </div>
  );
}

function Check({ on }: { on: boolean }) {
  return (
    <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-all duration-500 ${on ? 'bg-fg shadow-[0_0_10px_rgba(255,255,255,0.35)]' : 'ring-1 ring-inset ring-[#3A3A3A]'}`}>
      {on && (
        <svg width="8" height="8" viewBox="0 0 10 10">
          <path d="M1.5 5.2 4 7.5l4.5-5" stroke="#0A0A0A" strokeWidth="1.8" fill="none" />
        </svg>
      )}
    </span>
  );
}

export function Pills({ value, options, onChange }: { value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex flex-wrap rounded-[5px] bg-[#0A0A0A] p-0.5 ring-1 ring-inset ring-[#222]">
      {options.map(([v, label]) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={`rounded-[4px] px-2.5 py-1 text-[11.5px] transition-colors duration-300 ${value === v ? 'bg-fg text-ink' : 'text-muted hover:text-fg'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

