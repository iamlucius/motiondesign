import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import { db } from '../db/db';
import type { ChecklistItem, SetupDirection, SetupDoc, Trade } from '../db/types';
import { EditableText } from '../components/EditableText';
import { Sparkline } from '../components/Sparkline';
import { SetupSchematic } from './setups/SetupSchematic';
import { Gallery } from './setups/Gallery';
import { equitySeries, tradeStats } from '../lib/stats';
import { fmtR, pct, uid } from '../lib/format';
import { blankSetup, newSetupId } from '../db/seed';
import { useSetups } from '../db/setups';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const ease = [0.22, 1, 0.36, 1] as const;

export default function SetupsView() {
  const setups = useSetups();
  const trades = useLiveQuery(() => db.trades.toArray(), []);
  if (!setups || !trades) return <div className="h-[70vh]" />;

  const addModel = async () => {
    const order = setups.length ? Math.max(...setups.map((s) => s.order)) + 1 : 0;
    await db.setups.put(blankSetup(newSetupId(), { name: '', subtitle: '', direction: 'none', order }));
  };

  return (
    <div className="px-[var(--g)] pb-24">
      <div className="grid grid-cols-1 lg:grid-cols-2">
        <AnimatePresence initial={false}>
          {setups.map((doc, i) => (
            <motion.div
              key={doc.id}
              layout="position"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.3 } }}
              transition={{ duration: 0.7, ease }}
              className={`border-hair ${i % 2 === 0 ? 'lg:border-r' : ''} ${i > 0 ? 'border-t' : ''} ${i === 1 ? 'lg:border-t-0' : ''}`}
            >
              <SetupPanel doc={doc} trades={trades} index={i} total={setups.length} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <div className="border-t border-hair px-3 py-8">
        <button onClick={addModel} className="group flex items-center gap-3 text-[14px] text-muted transition-colors duration-500 hover:text-fg">
          <span className="flex h-8 w-8 items-center justify-center rounded-full text-[16px] font-extralight ring-1 ring-inset ring-[#2A2A2A] transition-colors duration-500 group-hover:ring-[#4A4A4A]">
            +
          </span>
          Add a model
        </button>
      </div>
    </div>
  );
}

function SetupPanel({ doc, trades, index, total }: { doc: SetupDoc; trades: Trade[]; index: number; total: number }) {
  const mine = useMemo(() => trades.filter((t) => t.setup === doc.id), [trades, doc.id]);
  const stats = useMemo(() => tradeStats(mine), [mine]);
  const series = useMemo(() => equitySeries(mine), [mine]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Partial, atomic updates so fields edited in quick succession never overwrite each other.
  const save = async (patch: Partial<SetupDoc>) => {
    const changed = await db.setups.update(doc.id, { ...patch, updatedAt: Date.now() });
    if (!changed && !(await db.setups.get(doc.id))) await db.setups.put({ ...blankSetup(doc.id), ...patch });
  };
  const setItems = (checklist: ChecklistItem[]) => save({ checklist });

  const remove = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 4000);
      return;
    }
    await db.transaction('rw', db.setups, db.images, async () => {
      await db.images.bulkDelete(doc.imageIds);
      await db.setups.delete(doc.id);
    });
  };

  return (
    <section className={`px-3 py-10 md:px-8 ${index % 2 === 0 ? 'lg:pl-3' : 'lg:pr-3'}`}>
      <div className="mb-2 flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <EditableText
            multiline={false}
            className="font-extralight leading-[1.05] tracking-tightest text-fg [font-size:clamp(40px,4.6vw,72px)]"
            value={doc.name}
            placeholder="[Model name]"
            onSave={(v) => save({ name: v })}
            ariaLabel="Model name"
          />
        </div>
        <span className="label shrink-0 pt-3 text-faint">Model {ROMAN[index] ?? index + 1}</span>
      </div>
      <EditableText multiline={false} className="text-[12.5px] text-muted" value={doc.subtitle} placeholder="[What the name stands for]" onSave={(v) => save({ subtitle: v })} />

      <div className="mt-8 rounded-[6px] bg-[#0E0E0E] px-4 py-5">
        <SetupSchematic key={doc.direction} direction={doc.direction} />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span className="label text-[9.5px] text-faint">Draw</span>
          <DirectionPicker value={doc.direction} onChange={(direction) => save({ direction })} />
        </div>
      </div>

      {/* Live stats */}
      <div className="mt-8 flex flex-wrap items-end justify-between gap-6 border-y border-hair py-5">
        <dl className="flex flex-wrap gap-x-8 gap-y-3">
          <Mini label="Trades" value={String(stats.count)} />
          <Mini label="Win rate" value={stats.count ? pct(stats.winRate) : '—'} />
          <Mini label="Avg R" value={stats.count ? fmtR(stats.avgR, { digits: 2 }) : '—'} />
          <Mini label="Total R" value={stats.count ? fmtR(stats.totalR) : '—'} tone={stats.totalR >= 0 ? 'pos' : 'neg'} />
        </dl>
        <Sparkline values={series} width={140} height={36} />
      </div>

      <div className="mt-8 space-y-7">
        <Block label="Concept">
          <EditableText className="text-[19px] font-light leading-snug text-fg" value={doc.concept} placeholder="[One-line description of the model]" onSave={(v) => save({ concept: v })} />
        </Block>

        <div className="grid grid-cols-1 gap-7 sm:grid-cols-2">
          <Block label="Timeframes">
            <div className="flex items-start gap-2 text-[14px] text-fg">
              <div className="min-w-0 flex-1">
                <EditableText multiline={false} value={doc.htfTf} placeholder="[HTF bias TF]" onSave={(v) => save({ htfTf: v })} />
              </div>
              <span className="pt-px text-muted">→</span>
              <div className="min-w-0 flex-1">
                <EditableText multiline={false} value={doc.entryTf} placeholder="[entry TF]" onSave={(v) => save({ entryTf: v })} />
              </div>
            </div>
          </Block>
          <Block label="Session">
            <EditableText className="text-[14px] text-fg" multiline={false} value={doc.session} placeholder="[e.g. London / NY AM]" onSave={(v) => save({ session: v })} />
          </Block>
        </div>

        <Block
          label="Conditions"
          aside={
            doc.checklist.some((c) => c.done) ? (
              <button className="text-[11px] text-faint transition-colors hover:text-fg" onClick={() => setItems(doc.checklist.map((c) => ({ ...c, done: false })))}>
                Reset ticks
              </button>
            ) : null
          }
        >
          <ul className="space-y-1">
            <AnimatePresence initial={false}>
              {doc.checklist.map((item) => (
                <motion.li
                  key={item.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.45 }}
                  className="group flex items-start gap-3 py-1"
                >
                  <button
                    onClick={() => setItems(doc.checklist.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c)))}
                    className={`mt-[3px] flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-[3px] ring-1 ring-inset transition-all duration-300 ${item.done ? 'bg-fg ring-fg shadow-[0_0_10px_rgba(255,255,255,0.35)]' : 'ring-[#3A3A3A] hover:ring-[#6A6A6A]'}`}
                    aria-label={item.done ? 'Untick' : 'Tick'}
                    aria-pressed={item.done}
                  >
                    {item.done && (
                      <svg width="9" height="9" viewBox="0 0 10 10">
                        <path d="M1.5 5.2 4 7.5l4.5-5" stroke="#0A0A0A" strokeWidth="1.6" fill="none" />
                      </svg>
                    )}
                  </button>
                  <div className={`min-w-0 flex-1 text-[14px] transition-colors duration-300 ${item.done ? 'text-muted line-through decoration-[#4a4a4a]' : 'text-fg'}`}>
                    <EditableText
                      multiline={false}
                      value={item.text}
                      placeholder={item.placeholder}
                      onSave={(v) => setItems(doc.checklist.map((c) => (c.id === item.id ? { ...c, text: v } : c)))}
                    />
                  </div>
                  <button
                    onClick={() => setItems(doc.checklist.filter((c) => c.id !== item.id))}
                    className="mt-0.5 text-[12px] text-faint opacity-0 transition-opacity duration-300 hover:text-fg focus:opacity-100 group-hover:opacity-100"
                    aria-label="Remove condition"
                  >
                    ×
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <button
            onClick={() => setItems([...doc.checklist, { id: uid(), text: '', placeholder: '[Condition]', done: false }])}
            className="mt-2 text-[12px] text-muted transition-colors hover:text-fg"
          >
            + Add condition
          </button>
        </Block>

        <div className="grid grid-cols-1 gap-7 sm:grid-cols-2">
          <Block label="Entry">
            <EditableText className="text-[14px] leading-relaxed text-fg" value={doc.entry} placeholder="[Entry rule]" onSave={(v) => save({ entry: v })} />
          </Block>
          <Block label="Stop">
            <EditableText className="text-[14px] leading-relaxed text-fg" value={doc.stop} placeholder="[Stop placement rule]" onSave={(v) => save({ stop: v })} />
          </Block>
          <Block label="Target">
            <EditableText className="text-[14px] leading-relaxed text-fg" value={doc.target} placeholder="[Target rule]" onSave={(v) => save({ target: v })} />
          </Block>
          <Block label="Invalidation">
            <EditableText className="text-[14px] leading-relaxed text-fg" value={doc.invalidation} placeholder="[When the model is invalid]" onSave={(v) => save({ invalidation: v })} />
          </Block>
        </div>

        <Gallery doc={doc} />

        {total > 1 && (
          <div className="flex justify-end pt-2">
            <button onClick={remove} className={`text-[11.5px] transition-colors hover:text-fg ${confirmDelete ? 'text-fg' : 'text-faint'}`}>
              {confirmDelete ? (mine.length ? `Remove this model? Its ${mine.length} trades will show as “Removed model”.` : 'Remove this model?') : 'Remove model'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function DirectionPicker({ value, onChange }: { value: SetupDirection; onChange: (d: SetupDirection) => void }) {
  const opts: { v: SetupDirection; label: string }[] = [
    { v: 'out', label: 'Inside → out' },
    { v: 'in', label: 'Outside → in' },
    { v: 'none', label: 'No arrow' },
  ];
  return (
    <div className="inline-flex rounded-[5px] bg-[#0A0A0A] p-0.5 ring-1 ring-inset ring-[#222]">
      {opts.map((o) => (
        <button
          key={o.v}
          onClick={() => onChange(o.v)}
          className={`rounded-[4px] px-2.5 py-1 text-[11px] transition-colors duration-300 ${value === o.v ? 'bg-fg text-ink' : 'text-muted hover:text-fg'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Block({ label, children, aside }: { label: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="label">{label}</span>
        {aside}
      </div>
      {children}
    </div>
  );
}

function Mini({ label, value, tone }: { label: string; value: string; tone?: 'pos' | 'neg' }) {
  return (
    <div>
      <dt className="label text-[9.5px]">{label}</dt>
      <dd className={`num mt-1 text-[18px] font-light ${tone === 'neg' ? 'text-neg' : tone === 'pos' ? 'text-pos' : 'text-fg'}`}>{value}</dd>
    </div>
  );
}
