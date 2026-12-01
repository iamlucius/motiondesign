import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, type MotionStyle } from 'framer-motion';
import type { Trade } from '../../db/types';
import { useSetupLabels } from '../../db/setups';
import { dayNum, fromDayNum, isoDate, todayISO } from '../../lib/dates';
import { fmtR, fmtRFixed, pct } from '../../lib/format';
import { AutoHeight } from '../../components/AutoHeight';
import { useReducedMotion } from '../../lib/hooks';

const ease = [0.22, 1, 0.36, 1] as const;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface DayData {
  r: number;
  n: number;
  wins: number;
  losses: number;
  trades: Trade[];
}

interface Cell {
  iso: string;
  day: number;
  inMonth: boolean;
}

const addMonths = (ym: string, k: number) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + k, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const monthName = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-GB', { month: 'long' });
};

/** Weeks (Mon–Sun) covering the month. */
function monthWeeks(ym: string): Cell[][] {
  const [y, m] = ym.split('-').map(Number);
  const first = dayNum(`${ym}-01`);
  const lead = (fromDayNum(first).getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(y, m, 0).getDate();
  const total = Math.ceil((lead + daysInMonth) / 7) * 7;
  const weeks: Cell[][] = [];
  for (let i = 0; i < total; i++) {
    const d = fromDayNum(first - lead + i);
    const iso = isoDate(d);
    if (i % 7 === 0) weeks.push([]);
    weeks[weeks.length - 1].push({ iso, day: d.getDate(), inMonth: iso.startsWith(ym) });
  }
  return weeks;
}

/**
 * A TradeZella-style monthly P&L calendar in R, in the LUCIUS palette: winning
 * days glow off-white (brighter = bigger), losing days are hatched grey, a
 * weekly summary runs down the right. Click a day to see its trades.
 */
export function TradeCalendar({ trades }: { trades: Trade[] }) {
  const today = todayISO();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [dir, setDir] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const reduced = useReducedMotion();
  const setupLabel = useSetupLabels();

  const byDay = useMemo(() => {
    const map = new Map<string, DayData>();
    for (const t of trades) {
      const d = map.get(t.date) ?? { r: 0, n: 0, wins: 0, losses: 0, trades: [] };
      d.r += t.r;
      d.n++;
      if (t.r > 0) d.wins++;
      else if (t.r < 0) d.losses++;
      d.trades.push(t);
      map.set(t.date, d);
    }
    return map;
  }, [trades]);

  const weeks = useMemo(() => monthWeeks(month), [month]);

  const stats = useMemo(() => {
    let r = 0;
    let n = 0;
    let wins = 0;
    let losses = 0;
    let days = 0;
    let best = -Infinity;
    let maxAbs = 0;
    for (const [iso, d] of byDay) {
      if (!iso.startsWith(month)) continue;
      r += d.r;
      n += d.n;
      wins += d.wins;
      losses += d.losses;
      days++;
      best = Math.max(best, d.r);
      maxAbs = Math.max(maxAbs, Math.abs(d.r));
    }
    return { r, n, days, winRate: wins + losses ? wins / (wins + losses) : 0, best: days ? best : 0, maxAbs: Math.max(1, maxAbs) };
  }, [byDay, month]);

  const go = (k: number) => {
    setDir(k);
    setSelected(null);
    setMonth((m) => addMonths(m, k));
  };
  const goToday = () => {
    const target = today.slice(0, 7);
    if (target === month) return;
    setDir(target > month ? 1 : -1);
    setSelected(null);
    setMonth(target);
  };

  const selectedData = selected ? byDay.get(selected) : undefined;
  const [year] = month.split('-');

  return (
    <div className="px-3">
      {/* Month header */}
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6 pb-7">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <div className="relative min-w-[200px] sm:min-w-[230px]">
            <p className="label mb-2">Month</p>
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.h3
                key={month}
                custom={dir}
                className="whitespace-nowrap font-serif font-light italic leading-none text-fg"
                style={{ fontSize: 'clamp(34px, 3.6vw, 52px)' }}
                initial={{ opacity: 0, x: dir * 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: dir * -18, transition: { duration: 0.35, ease } }}
                transition={{ duration: 0.55, ease }}
              >
                {monthName(month)} <span className="num font-sans text-[15px] not-italic tracking-normal text-muted">{year}</span>
              </motion.h3>
            </AnimatePresence>
          </div>
          <div className="flex items-center gap-1 pb-1">
            <NavButton label="Previous month" onClick={() => go(-1)}>
              ←
            </NavButton>
            <NavButton label="Next month" onClick={() => go(1)}>
              →
            </NavButton>
            <button onClick={goToday} className="btn-ghost ml-1 text-[11.5px]">
              Today
            </button>
          </div>
        </div>
        <dl className="flex flex-wrap gap-x-10 gap-y-3 pb-1">
          <MonthStat label="Net R" value={stats.r} format={(v) => fmtRFixed(v)} tone={stats.r >= 0 ? 'pos' : 'neg'} />
          <MonthStat label="Trades" value={stats.n} format={(v) => String(Math.round(v))} />
          <MonthStat label="Days traded" value={stats.days} format={(v) => String(Math.round(v))} />
          <MonthStat label="Win rate" value={stats.winRate} format={(v) => (stats.n ? pct(v) : '—')} />
          <MonthStat label="Best day" value={stats.best} format={(v) => (stats.days ? fmtRFixed(v) : '—')} />
        </dl>
      </div>

      {/* Weekday header */}
      <div className="grid grid-cols-7 gap-1.5 pb-2 md:grid-cols-[repeat(7,minmax(0,1fr))_minmax(118px,0.85fr)] md:gap-2">
        {WEEKDAYS.map((d) => (
          <span key={d} className="label px-1 text-[9.5px] text-faint">
            {d}
          </span>
        ))}
        <span className="label hidden px-1 text-[9.5px] text-faint md:block">Week</span>
      </div>

      {/* Grid */}
      <AutoHeight duration={0.55}>
        <div className="relative">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={month}
            custom={dir}
            initial={{ opacity: 0, x: dir * 36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -36, transition: { duration: 0.4, ease } }}
            transition={{ duration: 0.6, ease }}
            className="space-y-1.5 md:space-y-2"
          >
            {weeks.map((week, wi) => {
              let wr = 0;
              let wn = 0;
              let wd = 0;
              for (const c of week) {
                const d = c.inMonth ? byDay.get(c.iso) : undefined;
                if (d) {
                  wr += d.r;
                  wn += d.n;
                  wd++;
                }
              }
              return (
                <div key={wi} className="grid grid-cols-7 gap-1.5 md:grid-cols-[repeat(7,minmax(0,1fr))_minmax(118px,0.85fr)] md:gap-2">
                  {week.map((c, di) => (
                    <DayCell
                      key={c.iso}
                      cell={c}
                      data={c.inMonth ? byDay.get(c.iso) : undefined}
                      maxAbs={stats.maxAbs}
                      today={c.iso === today}
                      future={c.iso > today}
                      selected={selected === c.iso}
                      index={wi * 7 + di}
                      reduced={reduced}
                      onSelect={() => setSelected((s) => (s === c.iso ? null : c.iso))}
                    />
                  ))}
                  <motion.div
                    className="hidden flex-col justify-center rounded-[6px] px-3.5 ring-1 ring-inset ring-[#1C1C1C] md:flex"
                    initial={reduced ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.6, ease, delay: 0.15 + wi * 0.05 }}
                  >
                    <span className="label text-[9px] text-faint">Week {wi + 1}</span>
                    <span className={`num mt-1.5 text-[17px] font-light ${wd ? (wr >= 0 ? 'text-pos' : 'text-neg') : 'text-[#3A3A3A]'}`}>{wd ? fmtR(wr) : '—'}</span>
                    <span className="num mt-0.5 text-[10.5px] text-faint">
                      {wd ? `${wd} ${wd === 1 ? 'day' : 'days'} · ${wn} ${wn === 1 ? 'trade' : 'trades'}` : 'No trades'}
                    </span>
                  </motion.div>
                </div>
              );
            })}
          </motion.div>
        </AnimatePresence>
        </div>
      </AutoHeight>

      {/* Day detail */}
      <AutoHeight duration={0.55}>
        <AnimatePresence mode="wait" initial={false}>
          {selected && selectedData && (
            <motion.div
              key={selected}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4, transition: { duration: 0.2 } }}
              transition={{ duration: 0.5, ease }}
              className="mt-5 rounded-[6px] bg-[#0E0E0E] px-5 py-4 ring-1 ring-inset ring-[#1C1C1C]"
            >
              <div className="mb-3 flex items-baseline justify-between gap-4">
                <div className="flex items-baseline gap-4">
                  <span className="font-serif text-[24px] font-light italic text-fg">
                    {fromDayNum(dayNum(selected)).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
                  </span>
                  <span className={`num text-[15px] ${selectedData.r >= 0 ? 'text-pos' : 'text-neg'}`}>{fmtR(selectedData.r)}</span>
                </div>
                <button className="btn-ghost text-[11.5px]" onClick={() => setSelected(null)}>
                  Close
                </button>
              </div>
              <ul>
                {selectedData.trades.map((t, i) => (
                  <motion.li
                    key={t.id ?? i}
                    className="grid grid-cols-[90px_90px_56px_64px_1fr] items-baseline gap-x-3 border-t border-[#171717] py-2 text-[12.5px] md:grid-cols-[120px_110px_70px_80px_1fr]"
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.45, ease, delay: 0.08 + i * 0.05 }}
                  >
                    <span className="truncate text-fg">{t.instrument}</span>
                    <span className="truncate text-muted">{setupLabel(t.setup)}</span>
                    <span className="text-muted">{t.direction === 'long' ? 'Long' : 'Short'}</span>
                    <span className={`num text-right ${t.r >= 0 ? 'text-pos' : 'text-neg'}`}>{fmtR(t.r, { digits: 2 })}</span>
                    <span className="truncate text-faint">{t.notes || '—'}</span>
                  </motion.li>
                ))}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </AutoHeight>
    </div>
  );
}

/* ---------------------------------------------------------------------------- */

function DayCell({
  cell,
  data,
  maxAbs,
  today,
  future,
  selected,
  index,
  reduced,
  onSelect,
}: {
  cell: Cell;
  data?: DayData;
  maxAbs: number;
  today: boolean;
  future: boolean;
  selected: boolean;
  index: number;
  reduced: boolean;
  onSelect: () => void;
}) {
  const intensity = data ? Math.min(1, Math.abs(data.r) / maxAbs) : 0;
  let style: MotionStyle;
  if (!cell.inMonth) style = { background: 'transparent' };
  else if (!data) style = { background: '#0E0E0E', boxShadow: 'inset 0 0 0 1px #181818' };
  else if (data.r > 0)
    style = {
      background: `rgba(237,237,237,${(0.035 + 0.1 * intensity).toFixed(3)})`,
      boxShadow: `inset 0 0 0 1px rgba(237,237,237,${(0.09 + 0.2 * intensity).toFixed(3)}), 0 0 ${Math.round(8 + 22 * intensity)}px rgba(255,255,255,${(0.015 + 0.05 * intensity).toFixed(3)})`,
    };
  else if (data.r < 0)
    style = {
      backgroundColor: '#101010',
      backgroundImage: `repeating-linear-gradient(135deg, rgba(255,255,255,${(0.02 + 0.03 * intensity).toFixed(3)}) 0 1px, transparent 1px 7px)`,
      boxShadow: 'inset 0 0 0 1px #2A2A2A',
    };
  else style = { background: '#121212', boxShadow: 'inset 0 0 0 1px #242424' };

  const ring = selected ? 'ring-1 ring-fg/60' : today ? 'ring-1 ring-[#4A4A4A]' : '';
  const clickable = !!data;
  const wr = data && data.wins + data.losses ? data.wins / (data.wins + data.losses) : 0;

  return (
    <motion.button
      type="button"
      disabled={!clickable}
      onClick={clickable ? onSelect : undefined}
      initial={reduced ? false : { opacity: 0, y: 8, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, ease, delay: 0.04 + index * 0.012 }}
      whileHover={clickable && !reduced ? { y: -2, transition: { duration: 0.35, ease } } : undefined}
      style={style}
      className={`group relative flex h-[58px] flex-col rounded-[6px] p-1.5 text-left transition-[filter,box-shadow] duration-500 sm:h-[84px] sm:p-2.5 md:h-[100px] ${ring} ${clickable ? 'cursor-pointer hover:brightness-125' : 'cursor-default'}`}
      aria-label={data ? `${cell.iso}: ${fmtR(data.r)}, ${data.n} trades` : cell.iso}
    >
      <span className="flex items-center justify-between">
        <span className={`num text-[10.5px] ${!cell.inMonth ? 'text-[#262626]' : future ? 'text-[#3A3A3A]' : data ? 'text-muted' : 'text-[#4A4A4A]'}`}>{cell.day}</span>
        {today && <span className="h-1 w-1 rounded-full bg-fg shadow-[0_0_6px_rgba(255,255,255,0.9)]" />}
      </span>
      {data && (
        <span className="mt-auto">
          <span className={`num block text-[12px] font-light leading-none sm:text-[16px] md:text-[19px] ${data.r > 0 ? 'text-pos' : data.r < 0 ? 'text-neg' : 'text-muted'}`}>
            {fmtR(data.r)}
          </span>
          <span className="num mt-1 hidden text-[10.5px] text-faint sm:block">
            {data.n} {data.n === 1 ? 'trade' : 'trades'}
            {data.wins + data.losses ? ` · ${pct(wr)}` : ''}
          </span>
        </span>
      )}
    </motion.button>
  );
}

function NavButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="flex h-8 w-8 items-center justify-center rounded-full text-[13px] text-muted ring-1 ring-inset ring-[#2A2A2A] transition-colors duration-500 hover:bg-[#161616] hover:text-fg"
    >
      {children}
    </button>
  );
}

/** A stat whose number glides to its new value when the month changes. */
function MonthStat({ label, value, format, tone }: { label: string; value: number; format: (v: number) => string; tone?: 'pos' | 'neg' }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  const reduced = useReducedMotion();
  const fmt = useRef(format);
  fmt.current = format;
  // Rendered once; afterwards the text is driven by the animation below.
  const [initial] = useState(() => format(value));

  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    const el = ref.current;
    if (!el) return;
    if (reduced || from === value) {
      el.textContent = fmt.current(value);
      return;
    }
    const c = animate(from, value, { duration: 0.9, ease, onUpdate: (v) => (el.textContent = fmt.current(v)) });
    return () => c.stop();
  }, [value, reduced]);

  return (
    <div>
      <dt className="label text-[9.5px]">{label}</dt>
      <dd className={`num mt-1.5 text-[20px] font-light tracking-tight ${tone === 'neg' ? 'text-neg' : tone === 'pos' ? 'text-pos' : 'text-fg'}`}>
        <span ref={ref}>{initial}</span>
      </dd>
    </div>
  );
}
