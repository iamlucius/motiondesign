import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, type MotionStyle } from 'framer-motion';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useSettings } from '../db/settings';
import { Monogram } from '../components/Monogram';
import { Marquee } from '../components/Marquee';
import { FitTitle } from '../components/FitTitle';
import { DitherFigure } from '../fx/DitherFigure';
import { FxCanvas } from '../fx/FxCanvas';
import type { PresetName } from '../fx/presets';
import { sessionStatus, zoneDateTime, zoneLabel } from '../lib/market';
import { modelsLine, useSetups } from '../db/setups';
import type { LicenceMode } from '../licence/licence';
import type { Settings } from '../db/types';
import { useNow, useReducedMotion } from '../lib/hooks';
import { fmtR } from '../lib/format';
import { openView, useRoute, type ViewId } from '../lib/router';
import { todayISO } from '../lib/dates';
import { SettingsPanel } from '../components/SettingsPanel';
import { ExpandedView } from '../views/ExpandedView';
import { tradeStats } from '../lib/stats';
import { toDisplay } from '../lib/currency';
import { fmtMoney } from '../lib/format';

export interface CardDef {
  id: ViewId;
  title: string;
  numeral: string;
  preset: PresetName;
  desc: string;
}

export const CARDS: CardDef[] = [
  { id: 'trades', title: 'Trades', numeral: 'I', preset: 'steppedLine', desc: 'Every trade, in order. The curve of the record.' },
  { id: 'setups', title: 'Setups', numeral: 'II', preset: 'orbitIRLERL', desc: 'Two models. Nothing more.' },
  { id: 'treasury', title: 'Treasury', numeral: 'III', preset: 'dotSphere', desc: 'What was paid. What was taken.' },
  { id: 'oath', title: 'Oath', numeral: 'IV', preset: 'ditherBust', desc: 'The rules, kept daily.' },
];

const ease = [0.22, 1, 0.36, 1] as const;

/**
 * The hub. It sits underneath the home screen from the start; `revealed` turns
 * true as the arms part, which wakes the canvases and plays the entrance.
 */
export function Hub({
  revealed,
  onHome,
  licenceMode = 'owner',
  onUnlock,
}: {
  revealed: boolean;
  onHome: () => void;
  licenceMode?: LicenceMode;
  onUnlock?: () => void;
}) {
  const settings = useSettings();
  const route = useRoute();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const cards = useMemo(() => CARDS.filter((c) => settings.cards[c.id]), [settings.cards]);
  // Gentle nudge: your own trades exist and there's been no export for two weeks.
  const ownTrades = useLiveQuery(() => db.trades.filter((t) => !t.sample).count(), []) ?? 0;
  const backupDue = licenceMode !== 'demo' && ownTrades > 0 && Date.now() - settings.lastBackupAt > 14 * 86_400_000;
  const open = route.view && cards.some((c) => c.id === route.view) ? route.view : null;
  const n = cards.length;

  // Lock page scroll while a view is open.
  useEffect(() => {
    document.documentElement.style.overflow = open ? 'hidden' : '';
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, [open]);

  const gridStyle = { '--n': n } as unknown as MotionStyle;

  return (
    <motion.div className="relative flex min-h-screen flex-col overflow-x-hidden bg-ink [--g:16px] md:[--g:32px]" style={gridStyle} aria-hidden={!revealed}>
      <BlueprintLines n={n} />

      {/* Top bar */}
      <div className="relative z-10 flex h-14 items-center justify-between border-b border-hair px-[calc(var(--g)+12px)]">
        <button onClick={onHome} className="group -ml-1.5 flex items-center gap-3 rounded-[4px] px-1.5 py-1" aria-label="Back to the home screen" title="Home screen">
          <Monogram size={22} letter={settings.appName} className="text-fg transition-opacity duration-500 group-hover:opacity-70" />
          <span className="label text-fg transition-opacity duration-500 group-hover:opacity-70">{settings.appName}</span>
        </button>
        <div className="flex items-center gap-1">
          {licenceMode === 'demo' ? (
            <>
              <span className="mr-1 hidden rounded-full px-2.5 py-1 text-[10.5px] tracking-[0.12em] text-muted ring-1 ring-inset ring-[#2A2A2A] sm:inline">DEMO</span>
              <button onClick={onUnlock} className="btn-solid mr-2 px-3 py-1 text-[11.5px]">
                Unlock
              </button>
            </>
          ) : backupDue ? (
            <button
              onClick={() => setSettingsOpen(true)}
              title="Export a backup in Settings → Data"
              className="mr-2 rounded-full px-2.5 py-1 text-[10.5px] tracking-[0.12em] text-fg ring-1 ring-inset ring-[#4A4A4A] transition-colors duration-300 hover:bg-[#161616]"
            >
              BACK UP
            </button>
          ) : (
            settings.hasSampleData && (
              <button onClick={() => setSettingsOpen(true)} className="mr-2 rounded-full px-2.5 py-1 text-[10.5px] tracking-[0.12em] text-muted ring-1 ring-inset ring-[#2A2A2A] transition-colors duration-300 hover:text-fg">
                SAMPLE DATA
              </button>
            )
          )}
          <button className="btn-ghost" onClick={() => setSettingsOpen(true)}>
            Settings
          </button>
        </div>
        <Crosses n={n} />
      </div>

      <Header n={n} paused={!!open || !revealed} revealed={revealed} settings={settings} />

      {/* Cards */}
      <LayoutGroup>
        <section className="relative z-10 grid grid-cols-1 border-b border-hair px-[var(--g)] md:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]">
          {cards.map((c, i) => (
            <HubCard key={c.id} card={c} index={i} isOpen={open === c.id} paused={!!open || !revealed} revealed={revealed} />
          ))}
          <Crosses n={n} />
        </section>
        <AnimatePresence>{open && <ExpandedView key={open} card={cards.find((c) => c.id === open)!} onClose={() => openView(null)} />}</AnimatePresence>
      </LayoutGroup>

      {/* Marquee */}
      <div className="relative flex flex-1 items-end overflow-hidden pb-4 pt-6">
        <Marquee className="w-full" name={settings.appName} words={settings.marqueeWords} />
      </div>

      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} licenceMode={licenceMode} onUnlock={onUnlock} />
    </motion.div>
  );
}

/* ----------------------------------------------------------------------------
 * Blueprint hairlines: vertical lines at every column boundary, full height.
 * ------------------------------------------------------------------------- */
function BlueprintLines({ n }: { n: number }) {
  const xs = Array.from({ length: n + 1 }, (_, k) => k);
  return (
    <div className="pointer-events-none absolute inset-0 z-0" aria-hidden>
      {xs.map((k) => (
        <div
          key={k}
          className={`absolute inset-y-0 w-px bg-hair ${k === 0 || k === n ? '' : 'hidden md:block'}`}
          style={{ left: `calc(var(--g) + (100% - 2 * var(--g)) * ${k} / ${n})` }}
        />
      ))}
    </div>
  );
}

/** Tiny registration crosses where the hairlines meet a section's bottom edge. */
function Crosses({ n }: { n: number }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0 hidden md:block" aria-hidden>
      {Array.from({ length: n + 1 }, (_, k) => (
        <svg
          key={k}
          width="9"
          height="9"
          viewBox="0 0 9 9"
          className="absolute -bottom-[4.5px] -translate-x-1/2 text-[#3A3A3A]"
          style={{ left: `calc(var(--g) + (100% - 2 * var(--g)) * ${k} / ${n} + 0.5px)` }}
        >
          <path d="M4.5 0v9M0 4.5h9" stroke="currentColor" strokeWidth="1" />
        </svg>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Header
 * ------------------------------------------------------------------------- */
// Entrance: plays as the arms part (the doors take ~0.35s to start moving).
const hiddenUp = { opacity: 0, y: 14 };
const shown = { opacity: 1, y: 0 };

function Header({ n, paused, revealed, settings }: { n: number; paused: boolean; revealed: boolean; settings: Settings }) {
  const reduced = useReducedMotion();
  const now = useNow(20_000);
  const { date, time } = zoneDateTime(settings.homeZone, now);
  const status = sessionStatus(settings.sessions, now);
  const month = todayISO().slice(0, 7);
  const trades = useLiveQuery(() => db.trades.toArray(), []) ?? [];
  const monthR = trades.filter((t) => t.date.startsWith(month)).reduce((a, t) => a + t.r, 0);

  return (
    <header className="relative z-10 border-b border-hair px-[var(--g)]">
      {/* Faint dithered bust behind the right side */}
      <div className="pointer-events-none absolute -top-14 bottom-0 right-[calc(var(--g)+2%)] w-[46%] opacity-[0.15] md:w-[38%]" aria-hidden>
        <DitherFigure src={['/figures/bust', '/figures/statue']} fallback="bust" bustAngle={0.5} cell={4} align="bottom" paused={paused} delay={0.3} />
      </div>
      <div className="relative grid grid-cols-1 gap-y-8 py-12 md:[grid-template-columns:repeat(var(--n),minmax(0,1fr))] md:gap-y-0 md:py-14">
        {/* Title sits in the first column's box (between the first two hairlines). */}
        <motion.div
          className="min-w-0 px-3"
          initial={hiddenUp}
          animate={revealed ? shown : hiddenUp}
          transition={{ duration: reduced ? 0.4 : 1.1, ease, delay: revealed && !reduced ? 0.75 : 0 }}
        >
          <FitTitle text={`${settings.appName}.`} min={44} max={150} className="font-serif font-light italic leading-[0.8] text-fg" style={{ letterSpacing: '-0.012em' }} />
          <div className="mt-5 flex items-center gap-3">
            <span className="h-px w-8 bg-[#3A3A3A]" />
            <p className="text-[13px] text-muted">{settings.tagline}</p>
          </div>
        </motion.div>
        <motion.div
          className="flex items-end px-3 md:[grid-column-start:var(--n)]"
          initial={hiddenUp}
          animate={revealed ? shown : hiddenUp}
          transition={{ duration: reduced ? 0.4 : 1.1, ease, delay: revealed && !reduced ? 0.9 : 0 }}
        >
          <p className="max-w-[300px] text-[13px] leading-[1.7] text-muted">
            <span className="text-fg/80">{date}</span>, <span className="num">{time}</span> {zoneLabel(settings.homeZone)}.
            <br />
            <span className="inline-flex items-center gap-2">
              <span className={`inline-block h-1.5 w-1.5 rounded-full ${status.anyOpen ? 'bg-fg shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'bg-[#444]'}`} />
              {status.label}
            </span>
            <br />
            Net R this month: <span className={`num ${monthR >= 0 ? 'text-pos' : 'text-neg'}`}>{fmtR(monthR)}</span>
          </p>
        </motion.div>
      </div>
      <Crosses n={n} />
    </header>
  );
}

/* ----------------------------------------------------------------------------
 * Card
 * ------------------------------------------------------------------------- */
function HubCard({ card, index, isOpen, paused, revealed }: { card: CardDef; index: number; isOpen: boolean; paused: boolean; revealed: boolean }) {
  const [hover, setHover] = useState(false);
  const reduced = useReducedMotion();
  // Entrance plays when the hub is revealed — not when the card returns from its view.
  const mountedOnce = useRef(false);
  useEffect(() => {
    mountedOnce.current = true;
  }, []);
  useEffect(() => {
    if (isOpen) setHover(false);
  }, [isOpen]);
  return (
    <div className="relative h-[340px] p-3 md:h-[clamp(320px,43vh,480px)]">
      {isOpen ? (
        <div className="h-full w-full rounded-card bg-card/30" />
      ) : (
        <motion.button
          layoutId={`card-${card.id}`}
          onClick={() => openView(card.id)}
          onHoverStart={() => setHover(true)}
          onHoverEnd={() => setHover(false)}
          onFocus={() => setHover(true)}
          onBlur={() => setHover(false)}
          initial={mountedOnce.current ? false : { opacity: 0, y: 22 }}
          animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 22 }}
          transition={{
            layout: { duration: 0.8, ease },
            default: { duration: reduced ? 0.4 : 1.1, ease, delay: revealed && !isOpen && !reduced ? 0.95 + index * 0.1 : 0 },
          }}
          style={{ borderRadius: 6 }}
          className="group relative block h-full w-full overflow-hidden bg-card text-left transition-colors duration-700 ease-calm hover:bg-card-hover focus-visible:bg-card-hover"
          aria-label={`Open ${card.title}`}
        >
          <motion.span layoutId={`title-${card.id}`} className="absolute left-5 top-4 text-[15px] font-medium text-fg">
            {card.title}
          </motion.span>
          <span className="label absolute right-5 top-[18px] text-faint transition-colors duration-700 group-hover:text-muted">{card.numeral}</span>
          <motion.div layoutId={`fx-${card.id}`} className="absolute inset-x-[20%] inset-y-[20%]">
            <FxCanvas preset={card.preset} speed={hover ? 1.4 : 1} paused={paused} />
          </motion.div>
          <div className="absolute bottom-4 left-5 right-5">
            <p className="max-w-[260px] text-[12px] leading-[1.55] text-muted">{card.id === 'setups' ? <ModelsLine /> : card.desc}</p>
            <CardStat id={card.id} />
          </div>
        </motion.button>
      )}
    </div>
  );
}

function ModelsLine() {
  const setups = useSetups();
  return <>{modelsLine(setups?.length ?? 2)}</>;
}

function CardStat({ id }: { id: ViewId }) {
  const settings = useSettings();
  const setups = useSetups();
  const data = useLiveQuery(async () => {
    if (id === 'trades' || id === 'setups') return { trades: await db.trades.toArray() };
    if (id === 'treasury') return { ledger: await db.ledger.toArray(), accounts: await db.accounts.count() };
    if (id === 'oath') return { rules: await db.oathRules.count() };
    return {};
  }, [id]);
  if (!data) return <p className="mt-0.5 h-[18px]" />;
  let text = '';
  if (id === 'trades' && data.trades) {
    const s = tradeStats(data.trades);
    text = s.count ? `${s.count} ${s.count === 1 ? 'trade' : 'trades'} · ${fmtR(s.totalR)}` : 'No trades yet';
  } else if (id === 'setups' && data.trades && setups) {
    const counts = setups.map((m) => `${m.name || 'Untitled'} ${data.trades!.filter((t) => t.setup === m.id).length}`);
    text = setups.length <= 3 ? counts.join(' · ') : `${setups.length} models · ${data.trades.length} trades`;
  } else if (id === 'treasury' && data.ledger) {
    let net = 0;
    for (const e of data.ledger) {
      const v = toDisplay(e.amount, e.currency, settings);
      net += e.kind === 'payout' ? v : -v;
    }
    text = `${data.accounts} accounts · ${fmtMoney(net, settings.currency, { sign: true })}`;
  } else if (id === 'oath' && data.rules !== undefined) {
    text = `${data.rules} rules`;
  }
  return <p className="num mt-0.5 h-[18px] text-[11px] text-faint">{text}</p>;
}
