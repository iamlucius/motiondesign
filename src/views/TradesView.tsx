import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { chronological, streakLabel, tradeStats } from '../lib/stats';
import { fmtR, pct } from '../lib/format';
import { EquityReplay, type TradesViewMode } from './trades/EquityReplay';
import { TradeCalendar } from './trades/TradeCalendar';
import { useLocalPref } from '../lib/hooks';
import { TradesTable } from './trades/TradesTable';

export default function TradesView() {
  const raw = useLiveQuery(() => db.trades.toArray(), []);
  const trades = useMemo(() => (raw ? chronological(raw) : null), [raw]);
  const stats = useMemo(() => tradeStats(trades ?? []), [trades]);
  // Remember Chart vs Calendar per browser.
  const [view, setView] = useLocalPref<TradesViewMode>('lucius.trades.view', 'chart', ['chart', 'calendar']);

  if (!trades) return <div className="h-[70vh]" />;

  return (
    <div className="relative pb-24">
      <div className="relative px-[var(--g)]">
        <EquityReplay trades={trades} view={view} onViewChange={setView} calendar={<TradeCalendar trades={trades} />} />
      </div>

      {/* Stat strip — plain text, no boxes */}
      <div className="border-y border-hair px-[var(--g)]">
        <dl className="flex flex-wrap gap-x-14 gap-y-5 px-3 py-7">
          <Stat label="Total trades" value={String(stats.count)} />
          <Stat label="Win rate" value={stats.count ? pct(stats.winRate) : '—'} />
          <Stat label="Avg R" value={stats.count ? fmtR(stats.avgR, { digits: 2 }) : '—'} />
          <Stat label="Best trade" value={stats.count ? fmtR(stats.best) : '—'} />
          <Stat label="Current streak" value={streakLabel(stats.streak)} />
        </dl>
      </div>

      <div className="px-[var(--g)] pt-10">
        <div className="mb-5 flex items-baseline justify-between px-3">
          <h2 className="text-[22px] font-light tracking-tight text-fg">The record</h2>
          <span className="text-[12px] text-faint">Newest first</span>
        </div>
        <TradesTable trades={trades} />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="label">{label}</dt>
      <dd className="num mt-1.5 text-[22px] font-light tracking-tight text-fg">{value}</dd>
    </div>
  );
}
