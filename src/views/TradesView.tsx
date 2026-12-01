import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { chronological, streakLabel, tradeStats } from '../lib/stats';
import { fmtR, pct } from '../lib/format';
import { EquityReplay, type TradesViewMode } from './trades/EquityReplay';
import { TradeCalendar } from './trades/TradeCalendar';
import { useLocalPref } from '../lib/hooks';
import { PosterDialog } from '../poster/PosterDialog';
import { TradesTable } from './trades/TradesTable';

export default function TradesView() {
  const raw = useLiveQuery(() => db.trades.toArray(), []);
  const trades = useMemo(() => (raw ? chronological(raw) : null), [raw]);
  const stats = useMemo(() => tradeStats(trades ?? []), [trades]);
  // Remember Chart vs Calendar per browser.
  const [view, setView] = useLocalPref<TradesViewMode>('lucius.trades.view', 'chart', ['chart', 'calendar']);
  const [posterOpen, setPosterOpen] = useState(false);

  if (!trades) return <div className="h-[70vh]" />;

  return (
    <div className="relative pb-24">
      <div className="relative px-[var(--g)]">
        <EquityReplay
          trades={trades}
          view={view}
          onViewChange={setView}
          calendar={<TradeCalendar trades={trades} />}
          actions={
            <button onClick={() => setPosterOpen(true)} className="btn-ghost flex items-center gap-2 py-[7px] ring-1 ring-inset ring-[#262626]" title="Create a monthly poster">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
                <rect x="2.5" y="1.5" width="11" height="13" rx="1" />
                <circle cx="8" cy="6.5" r="2" />
                <path d="M5 12.5h6" strokeLinecap="round" />
              </svg>
              Poster
            </button>
          }
        />
        <PosterDialog open={posterOpen} onClose={() => setPosterOpen(false)} trades={trades} />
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
