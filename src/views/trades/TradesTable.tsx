import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { db } from '../../db/db';
import type { Direction, SetupId, Trade } from '../../db/types';
import { useSetupLabels, useSetups } from '../../db/setups';
import { fmtDate, todayISO } from '../../lib/dates';
import { fmtR } from '../../lib/format';
import { storeImage } from '../../lib/hooks';
import { Lightbox } from '../../components/Lightbox';

const COLS = 'grid-cols-[36px_104px_1fr_92px_64px_72px_28px_96px] md:grid-cols-[44px_120px_minmax(90px,1fr)_110px_76px_84px_minmax(120px,2fr)_32px_110px]';

export function TradesTable({ trades }: { trades: Trade[] }) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [lightbox, setLightbox] = useState<number | null>(null);
  // Newest first; numbering follows chronological order.
  const rows = useMemo(() => trades.map((t, i) => ({ t, no: i + 1 })).reverse(), [trades]);
  const instruments = useMemo(() => [...new Set(trades.map((t) => t.instrument))].sort(), [trades]);
  const shots = useMemo(() => trades.filter((t) => t.screenshotId).map((t) => t.screenshotId!), [trades]);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[760px]">
        <div className={`grid ${COLS} items-center gap-x-3 border-b border-hair px-3 pb-3`}>
          {['#', 'Date', 'Instrument', 'Setup', 'Dir', 'R', 'Notes', '', ''].map((h, i) => (
            <span key={i} className={`label ${i === 5 ? 'text-right' : ''} ${i === 6 ? 'hidden md:block' : ''}`}>
              {h}
            </span>
          ))}
        </div>

        {/* + Add trade */}
        <AnimatePresence initial={false} mode="wait">
          {adding ? (
            <motion.div key="form" className="overflow-hidden" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.5 }}>
              <TradeForm instruments={instruments} onDone={() => setAdding(false)} />
            </motion.div>
          ) : (
            <motion.button
              key="add"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAdding(true)}
              className="flex w-full items-center gap-3 border-b border-hair px-3 py-3.5 text-left text-[13px] text-muted transition-colors duration-500 hover:bg-[#111] hover:text-fg"
            >
              <span className="w-[36px] md:w-[44px]">+</span> Add trade
            </motion.button>
          )}
        </AnimatePresence>

        {rows.map(({ t, no }) =>
          editing === t.id ? (
            <TradeForm key={t.id} trade={t} instruments={instruments} onDone={() => setEditing(null)} />
          ) : (
            <Row key={t.id} t={t} no={no} onEdit={() => setEditing(t.id!)} onShot={() => setLightbox(shots.indexOf(t.screenshotId!))} />
          ),
        )}
        {rows.length === 0 && <p className="px-3 py-10 text-[13px] text-faint">The record is empty. Every trade, in order, starts with the first.</p>}
      </div>
      <Lightbox ids={shots} index={lightbox !== null && lightbox >= 0 ? lightbox : null} onClose={() => setLightbox(null)} caption="Trade screenshot" />
    </div>
  );
}

function Row({ t, no, onEdit, onShot }: { t: Trade; no: number; onEdit: () => void; onShot: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const label = useSetupLabels();
  useEffect(() => {
    if (!confirm) return;
    const id = setTimeout(() => setConfirm(false), 3000);
    return () => clearTimeout(id);
  }, [confirm]);
  return (
    <div className={`group grid ${COLS} items-center gap-x-3 border-b border-[#151515] px-3 py-3 text-[13px] transition-colors duration-500 hover:bg-[#101010]`}>
      <span className="num text-faint">{String(no).padStart(2, '0')}</span>
      <span className="num text-fg/90">{fmtDate(t.date)}</span>
      <span className="truncate text-fg">{t.instrument}</span>
      <span className="truncate text-muted">{label(t.setup)}</span>
      <span className="text-muted">{t.direction === 'long' ? 'Long' : 'Short'}</span>
      <span className={`num text-right ${t.r >= 0 ? 'text-pos' : 'text-neg'}`}>{fmtR(t.r, { digits: 2 })}</span>
      <span className="hidden truncate text-muted md:block" title={t.notes}>
        {t.notes || <span className="text-[#3a3a3a]">—</span>}
      </span>
      <span>
        {t.screenshotId ? (
          <button onClick={onShot} className="text-muted transition-colors hover:text-fg" aria-label="View screenshot" title="View screenshot">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4">
              <rect x="3" y="5" width="18" height="14" rx="1.5" />
              <path d="m3 16 5-5 4 4 3-3 6 6" />
            </svg>
          </button>
        ) : null}
      </span>
      <span className="flex justify-end gap-1 opacity-0 transition-opacity duration-300 focus-within:opacity-100 group-hover:opacity-100">
        <button className="btn-ghost px-1.5 py-0.5 text-[11.5px]" onClick={onEdit}>
          Edit
        </button>
        <button
          className={`btn-ghost px-1.5 py-0.5 text-[11.5px] ${confirm ? 'text-fg' : ''}`}
          onClick={async () => {
            if (!confirm) return setConfirm(true);
            if (t.screenshotId) await db.images.delete(t.screenshotId);
            await db.trades.delete(t.id!);
          }}
        >
          {confirm ? 'Sure?' : 'Delete'}
        </button>
      </span>
    </div>
  );
}

function TradeForm({ trade, instruments, onDone }: { trade?: Trade; instruments: string[]; onDone: () => void }) {
  const [date, setDate] = useState(trade?.date ?? todayISO());
  const [instrument, setInstrument] = useState(trade?.instrument ?? '');
  const setups = useSetups() ?? [];
  const [setup, setSetup] = useState<SetupId>(trade?.setup ?? '');
  // Default to the first model once they've loaded.
  useEffect(() => {
    if (!setup && setups.length) setSetup(setups[0].id);
  }, [setup, setups]);
  const [direction, setDirection] = useState<Direction>(trade?.direction ?? 'long');
  const [r, setR] = useState(trade ? String(trade.r) : '');
  const [notes, setNotes] = useState(trade?.notes ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [removeShot, setRemoveShot] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const firstRef = useRef<HTMLInputElement>(null);
  useEffect(() => firstRef.current?.focus(), []);

  const save = async (e?: FormEvent) => {
    e?.preventDefault();
    const rv = parseFloat(r.replace('−', '-').replace(/r$/i, ''));
    if (!date) return setErr('Date required.');
    if (!instrument.trim()) return setErr('Instrument required.');
    if (!Number.isFinite(rv)) return setErr('R result must be a number, e.g. 2.1 or -1.');
    if (!setup) return setErr('Add a model in Setups first.');
    let screenshotId = removeShot ? undefined : trade?.screenshotId;
    if (file) {
      if (trade?.screenshotId) await db.images.delete(trade.screenshotId);
      screenshotId = await storeImage(file, 'trade');
    } else if (removeShot && trade?.screenshotId) {
      await db.images.delete(trade.screenshotId);
    }
    const data: Trade = {
      ...(trade ?? {}),
      date,
      instrument: instrument.trim().toUpperCase(),
      setup,
      direction,
      r: Math.round(rv * 100) / 100,
      notes: notes.trim(),
      screenshotId,
      createdAt: trade?.createdAt ?? Date.now(),
    };
    if (trade?.id) await db.trades.put({ ...data, id: trade.id, sample: trade.sample });
    else await db.trades.add(data);
    onDone();
  };

  return (
    <form onSubmit={save} className="border-b border-hair bg-[#0E0E0E] px-3 py-4" onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), onDone())}>
      <div className="flex flex-wrap items-end gap-2.5">
        <Field label="Date">
          <input ref={firstRef} type="date" className="field num w-[150px]" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field label="Instrument">
          <input className="field w-[120px] uppercase" list="lucius-instruments" value={instrument} onChange={(e) => setInstrument(e.target.value)} placeholder="EURUSD" />
          <datalist id="lucius-instruments">
            {instruments.map((i) => (
              <option key={i} value={i} />
            ))}
          </datalist>
        </Field>
        <Field label="Setup">
          <select className="field w-[150px]" value={setup} onChange={(e) => setSetup(e.target.value as SetupId)}>
            {setups.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name || 'Untitled model'}
              </option>
            ))}
            {trade && !setups.some((m) => m.id === trade.setup) && <option value={trade.setup}>Removed model</option>}
          </select>
        </Field>
        <Field label="Direction">
          <select className="field w-[96px]" value={direction} onChange={(e) => setDirection(e.target.value as Direction)}>
            <option value="long">Long</option>
            <option value="short">Short</option>
          </select>
        </Field>
        <Field label="R result">
          <input className="field num w-[88px] text-right" inputMode="decimal" value={r} onChange={(e) => setR(e.target.value)} placeholder="+2.1" />
        </Field>
        <Field label="Notes" grow>
          <input className="field w-full min-w-[160px]" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
        </Field>
        <Field label="Screenshot">
          <div className="flex items-center gap-1.5">
            <button type="button" className="btn-ghost ring-1 ring-inset ring-[#2A2A2A]" onClick={() => fileRef.current?.click()}>
              {file ? file.name.slice(0, 14) : trade?.screenshotId && !removeShot ? 'Replace' : 'Attach'}
            </button>
            {trade?.screenshotId && !removeShot && !file && (
              <button type="button" className="btn-ghost" onClick={() => setRemoveShot(true)}>
                Remove
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </div>
        </Field>
        <div className="ml-auto flex gap-1.5">
          <button type="button" className="btn-ghost" onClick={onDone}>
            Cancel
          </button>
          <button type="submit" className="btn-solid">
            {trade ? 'Save' : '+ Add'}
          </button>
        </div>
      </div>
      <p className="mt-2 h-4 text-[11.5px] text-neg">{err}</p>
    </form>
  );
}

function Field({ label, children, grow }: { label: string; children: React.ReactNode; grow?: boolean }) {
  return (
    <label className={`flex flex-col gap-1.5 ${grow ? 'min-w-[160px] flex-1' : ''}`}>
      <span className="label text-[9.5px]">{label}</span>
      {children}
    </label>
  );
}
