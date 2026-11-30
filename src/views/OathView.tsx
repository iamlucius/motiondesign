import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import { db } from '../db/db';
import type { OathLog, OathRule } from '../db/types';
import { EditableText } from '../components/EditableText';
import { addDays, fmtDateShort, todayISO } from '../lib/dates';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];

/** Consecutive kept days ending today (or yesterday, if today is not yet marked). */
function ruleStreak(ruleId: number, logs: Map<string, OathLog>, today: string) {
  let d = today;
  if (!logs.has(`${d}:${ruleId}`)) d = addDays(d, -1);
  let n = 0;
  for (let i = 0; i < 3650; i++) {
    const l = logs.get(`${d}:${ruleId}`);
    if (!l || !l.kept) break;
    n++;
    d = addDays(d, -1);
  }
  return n;
}

function oathStreak(rules: OathRule[], logs: Map<string, OathLog>, today: string) {
  if (!rules.length) return 0;
  const allKept = (d: string) => rules.every((r) => logs.get(`${d}:${r.id}`)?.kept);
  const anyMarked = (d: string) => rules.some((r) => logs.has(`${d}:${r.id}`));
  let d = today;
  if (!anyMarked(d)) d = addDays(d, -1);
  let n = 0;
  for (let i = 0; i < 3650 && allKept(d); i++) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export default function OathView() {
  const rules = useLiveQuery(() => db.oathRules.orderBy('order').toArray(), []);
  const logsArr = useLiveQuery(() => db.oathLogs.toArray(), []);
  const today = todayISO();
  const logs = useMemo(() => new Map((logsArr ?? []).map((l) => [l.id, l])), [logsArr]);
  if (!rules || !logsArr) return <div className="h-[70vh]" />;

  const streak = oathStreak(rules, logs, today);
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));

  const mark = async (ruleId: number, kept: boolean) => {
    const id = `${today}:${ruleId}`;
    const cur = logs.get(id);
    if (cur && cur.kept === kept) await db.oathLogs.delete(id);
    else await db.oathLogs.put({ id, date: today, ruleId, kept });
  };

  const addRule = async () => {
    const order = rules.length ? Math.max(...rules.map((r) => r.order)) + 1 : 0;
    await db.oathRules.add({ text: '', order });
  };

  const removeRule = async (id: number) => {
    await db.transaction('rw', db.oathRules, db.oathLogs, async () => {
      await db.oathRules.delete(id);
      await db.oathLogs.where('ruleId').equals(id).delete();
    });
  };

  return (
    <div className="px-[var(--g)] pb-24">
      <div className="flex flex-wrap items-end justify-between gap-6 px-3 pb-10 pt-12 md:pt-16">
        <div>
          <p className="label mb-3">The oath</p>
          <h2 className="font-extralight leading-[0.95] tracking-tightest text-fg" style={{ fontSize: 'clamp(40px, 5.5vw, 88px)' }}>
            Kept, daily.
          </h2>
        </div>
        <div className="text-right">
          <p className="label mb-2">Oath streak</p>
          <p className="num font-extralight leading-none tracking-tightest text-accent" style={{ fontSize: 'clamp(40px, 5vw, 80px)' }}>
            {streak}
            <span className="ml-2 text-[14px] tracking-normal text-muted">{streak === 1 ? 'day' : 'days'}</span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-[48px_1fr] gap-x-4 border-y border-hair px-3 py-3 md:grid-cols-[72px_1fr_200px_150px]">
        <span className="label col-span-2">Today · {fmtDateShort(today)}</span>
        <span className="label hidden text-faint md:block">Last 14 days</span>
        <span className="label hidden text-right text-faint md:block">Today</span>
      </div>

      <ol>
        <AnimatePresence initial={false}>
          {rules.map((rule, i) => {
            const todayLog = logs.get(`${today}:${rule.id}`);
            const s = ruleStreak(rule.id!, logs, today);
            return (
              <motion.li
                key={rule.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.6 }}
                className="group grid grid-cols-[48px_1fr] gap-x-4 border-b border-[#151515] px-3 py-7 md:grid-cols-[72px_1fr_200px_150px] md:items-center"
              >
                <span className="num pt-2 text-[13px] text-faint md:pt-0">{ROMAN[i] ?? i + 1}.</span>
                <div className="min-w-0">
                  <EditableText
                    className="text-[clamp(22px,2.6vw,38px)] font-extralight leading-[1.15] tracking-tight text-fg"
                    multiline={false}
                    value={rule.text}
                    placeholder="[Write a rule]"
                    onSave={(v) => db.oathRules.update(rule.id!, { text: v })}
                  />
                  <p className="num mt-2 text-[11.5px] text-faint">
                    {s ? `Kept ${s} ${s === 1 ? 'day' : 'days'} running` : 'No current streak'}
                    <button onClick={() => removeRule(rule.id!)} className="ml-4 opacity-0 transition-opacity hover:text-fg focus:opacity-100 group-hover:opacity-100">
                      Remove
                    </button>
                  </p>
                </div>
                <div className="col-start-2 mt-4 flex items-center gap-[3px] md:col-start-auto md:mt-0">
                  {days.map((d) => {
                    const l = logs.get(`${d}:${rule.id}`);
                    return (
                      <span
                        key={d}
                        title={`${fmtDateShort(d)} · ${l ? (l.kept ? 'kept' : 'broken') : 'unmarked'}`}
                        className={`h-[9px] w-[9px] rounded-[1.5px] ${l ? (l.kept ? 'bg-fg/85' : 'bg-[#3E3E3E]') : 'ring-1 ring-inset ring-[#222]'}`}
                      />
                    );
                  })}
                </div>
                <div className="col-start-2 mt-4 flex gap-1.5 md:col-start-auto md:mt-0 md:justify-end">
                  <button
                    onClick={() => mark(rule.id!, true)}
                    className={`rounded-[4px] px-3 py-1.5 text-[12px] ring-1 ring-inset transition-all duration-500 ${todayLog?.kept ? 'bg-fg text-ink ring-fg shadow-[0_0_14px_rgba(255,255,255,0.25)]' : 'text-muted ring-[#2A2A2A] hover:text-fg'}`}
                    aria-pressed={!!todayLog?.kept}
                  >
                    Kept
                  </button>
                  <button
                    onClick={() => mark(rule.id!, false)}
                    className={`rounded-[4px] px-3 py-1.5 text-[12px] ring-1 ring-inset transition-all duration-500 ${todayLog && !todayLog.kept ? 'bg-[#3A3A3A] text-fg ring-[#3A3A3A]' : 'text-muted ring-[#2A2A2A] hover:text-fg'}`}
                    aria-pressed={!!todayLog && !todayLog.kept}
                  >
                    Broken
                  </button>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
      <button onClick={addRule} className="mt-2 px-3 py-4 text-[13px] text-muted transition-colors hover:text-fg">
        + Add rule
      </button>
    </div>
  );
}
