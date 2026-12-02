import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { Monogram } from '../components/Monogram';
import { Marquee } from '../components/Marquee';
import { FitTitle } from '../components/FitTitle';
import { DitherFigure } from '../fx/DitherFigure';
import { FxCanvas } from '../fx/FxCanvas';
import { sessionStatus, zoneDateTime, zoneLabel } from '../lib/market';
import { useNow, useReducedMotion } from '../lib/hooks';
import { openView, useRoute } from '../lib/router';
import { useProgress } from '../lib/progress';
import { LESSONS, type Lesson } from '../lessons/lessons';
import type { LessonId } from '../lessons/ids';
import { ExpandedView } from '../views/ExpandedView';
import { AboutPanel } from '../components/AboutPanel';
import { SITE } from '../config';

const ease = [0.22, 1, 0.36, 1] as const;

/** Four columns on wide screens (two on tablets, one on phones), two rows of cards. */
const ROWS = [LESSONS.slice(0, 4), LESSONS.slice(4, 8)];

/** Which column hairlines show at which width: the edges always, the middle from md, the quarters from lg. */
const lineVis = (k: number) => (k === 0 || k === 4 ? '' : k === 2 ? 'hidden md:block' : 'hidden lg:block');

/**
 * The hub. It sits underneath the home screen from the start; `revealed` turns
 * true as the arms part, which wakes the canvases and plays the entrance.
 */
export function Hub({ revealed, onHome }: { revealed: boolean; onHome: () => void }) {
  const route = useRoute();
  const progress = useProgress();
  const [aboutOpen, setAboutOpen] = useState(false);
  const open = route.view;
  const studiedCount = LESSONS.filter((l) => progress.studied[l.id]).length;

  // Lock page scroll while a view is open.
  useEffect(() => {
    document.documentElement.style.overflow = open ? 'hidden' : '';
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, [open]);

  // Lesson → lesson: fold back into the hub, then open the next card.
  const timer = useRef<number>();
  const navigate = useCallback((id: LessonId) => {
    openView(null);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => openView(id), 820);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  let index = 0;
  return (
    <motion.div className="relative flex min-h-screen flex-col overflow-x-hidden bg-ink [--g:16px] md:[--g:32px]" aria-hidden={!revealed}>
      <BlueprintLines />

      {/* Top bar */}
      <div className="relative z-10 flex h-14 items-center justify-between border-b border-hair px-[calc(var(--g)+12px)]">
        <button onClick={onHome} className="group -ml-1.5 flex items-center gap-3 rounded-[4px] px-1.5 py-1" aria-label="Back to the home screen" title="Home screen">
          <Monogram size={22} letter={SITE.appName} className="text-fg transition-opacity duration-500 group-hover:opacity-70" />
          <span className="label text-fg transition-opacity duration-500 group-hover:opacity-70">{SITE.appName}</span>
          <span className="label hidden text-faint transition-opacity duration-500 group-hover:opacity-70 sm:inline">· Academy</span>
        </button>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setAboutOpen(true)}
            className="num mr-2 rounded-full px-2.5 py-1 text-[10.5px] tracking-[0.12em] text-muted ring-1 ring-inset ring-[#2A2A2A] transition-colors duration-300 hover:text-fg"
            title="Lessons marked studied"
          >
            {studiedCount} / {LESSONS.length} STUDIED
          </button>
          <button className="btn-ghost" onClick={() => setAboutOpen(true)}>
            About
          </button>
        </div>
        <Crosses />
      </div>

      <Header paused={!!open || !revealed} revealed={revealed} studied={studiedCount} />

      {/* Cards: four on top, four below */}
      <LayoutGroup>
        {ROWS.map((row, r) => (
          <section key={r} className="relative z-10 grid grid-cols-1 border-b border-hair px-[var(--g)] md:grid-cols-2 lg:grid-cols-4">
            {row.map((c) => (
              <HubCard key={c.id} card={c} index={index++} isOpen={open === c.id} paused={!!open || !revealed} revealed={revealed} studied={!!progress.studied[c.id]} />
            ))}
            <Crosses />
          </section>
        ))}
        <AnimatePresence>
          {open && <ExpandedView key={open} card={LESSONS.find((c) => c.id === open)!} onClose={() => openView(null)} onNavigate={navigate} />}
        </AnimatePresence>
      </LayoutGroup>

      {/* Marquee */}
      <div className="relative flex flex-1 items-end overflow-hidden pb-4 pt-6">
        <Marquee className="w-full" name={SITE.appName} words={SITE.marqueeWords} />
      </div>

      <AboutPanel open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </motion.div>
  );
}

/* ----------------------------------------------------------------------------
 * Blueprint hairlines: vertical lines at every column boundary, full height.
 * ------------------------------------------------------------------------- */
function BlueprintLines() {
  return (
    <div className="pointer-events-none absolute inset-0 z-0" aria-hidden>
      {[0, 1, 2, 3, 4].map((k) => (
        <div key={k} className={`absolute inset-y-0 w-px bg-hair ${lineVis(k)}`} style={{ left: `calc(var(--g) + (100% - 2 * var(--g)) * ${k} / 4)` }} />
      ))}
    </div>
  );
}

/** Tiny registration crosses where the hairlines meet a section's bottom edge. */
function Crosses() {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0 hidden md:block" aria-hidden>
      {[0, 1, 2, 3, 4].map((k) => (
        <svg
          key={k}
          width="9"
          height="9"
          viewBox="0 0 9 9"
          className={`absolute -bottom-[4.5px] -translate-x-1/2 text-[#3A3A3A] ${lineVis(k)}`}
          style={{ left: `calc(var(--g) + (100% - 2 * var(--g)) * ${k} / 4 + 0.5px)` }}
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

function Header({ paused, revealed, studied }: { paused: boolean; revealed: boolean; studied: number }) {
  const reduced = useReducedMotion();
  const now = useNow(20_000);
  const { date, time } = zoneDateTime(SITE.homeZone, now);
  const status = sessionStatus(SITE.sessions, now);

  return (
    <header className="relative z-10 border-b border-hair px-[var(--g)]">
      {/* Faint dithered bust behind the right side */}
      <div className="pointer-events-none absolute -top-14 bottom-0 right-[calc(var(--g)+2%)] w-[46%] opacity-[0.15] md:w-[38%]" aria-hidden>
        <DitherFigure src={['/figures/bust', '/figures/statue']} fallback="bust" bustAngle={0.5} cell={4} align="bottom" paused={paused} delay={0.3} />
      </div>
      <div className="relative grid grid-cols-1 gap-y-8 py-12 md:grid-cols-2 md:gap-y-0 md:py-14 lg:grid-cols-4">
        {/* Title sits in the first column's box (between the first two hairlines). */}
        <motion.div
          className="min-w-0 px-3"
          initial={hiddenUp}
          animate={revealed ? shown : hiddenUp}
          transition={{ duration: reduced ? 0.4 : 1.1, ease, delay: revealed && !reduced ? 0.75 : 0 }}
        >
          <FitTitle text={`${SITE.appName}.`} min={44} max={150} className="font-serif font-light italic leading-[0.8] text-fg" style={{ letterSpacing: '-0.012em' }} />
          <div className="mt-5 flex items-center gap-3">
            <span className="h-px w-8 shrink-0 bg-[#3A3A3A]" />
            <p className="text-[13px] text-muted">{SITE.tagline}</p>
          </div>
        </motion.div>
        <motion.div
          className="flex items-end px-3 md:col-start-2 lg:col-start-4"
          initial={hiddenUp}
          animate={revealed ? shown : hiddenUp}
          transition={{ duration: reduced ? 0.4 : 1.1, ease, delay: revealed && !reduced ? 0.9 : 0 }}
        >
          <p className="max-w-[300px] text-[13px] leading-[1.7] text-muted">
            <span className="text-fg/80">{date}</span>, <span className="num">{time}</span> {zoneLabel(SITE.homeZone)}.
            <br />
            <span className="inline-flex items-center gap-2">
              <span className={`inline-block h-1.5 w-1.5 rounded-full ${status.anyOpen ? 'bg-fg shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'bg-[#444]'}`} />
              {status.label}
            </span>
            <br />
            Lessons studied:{' '}
            <span className={`num ${studied ? 'text-pos' : 'text-neg'}`}>
              {studied} of {LESSONS.length}
            </span>
          </p>
        </motion.div>
      </div>
      <Crosses />
    </header>
  );
}

/* ----------------------------------------------------------------------------
 * Card
 * ------------------------------------------------------------------------- */
function HubCard({ card, index, isOpen, paused, revealed, studied }: { card: Lesson; index: number; isOpen: boolean; paused: boolean; revealed: boolean; studied: boolean }) {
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
    <div className="relative h-[300px] p-3 md:h-[clamp(280px,37vh,420px)]">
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
          onPointerMove={
            card.bonus
              ? (e) => {
                  // Straight to CSS variables: no re-render per pointer move.
                  const el = e.currentTarget;
                  const r = el.getBoundingClientRect();
                  el.style.setProperty('--mx', `${e.clientX - r.left}px`);
                  el.style.setProperty('--my', `${e.clientY - r.top}px`);
                }
              : undefined
          }
          initial={mountedOnce.current ? false : { opacity: 0, y: 22 }}
          animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 22 }}
          transition={{
            layout: { duration: 0.8, ease },
            default: { duration: reduced ? 0.4 : 1.1, ease, delay: revealed && !isOpen && !reduced ? 0.95 + index * 0.08 : 0 },
          }}
          style={{ borderRadius: 6 }}
          className={`group relative block h-full w-full overflow-hidden bg-card text-left transition-colors duration-700 ease-calm hover:bg-card-hover focus-visible:bg-card-hover ${card.bonus ? 'shiny' : ''}`}
          aria-label={`Open lesson ${card.numeral}: ${card.title}`}
        >
          {card.bonus && <span className="shiny-glare" aria-hidden />}
          <motion.span layoutId={`title-${card.id}`} className={`absolute left-5 top-4 z-[3] text-[15px] font-medium text-fg ${card.bonus ? 'shimmer-text' : ''}`}>
            {card.title}
          </motion.span>
          <span className="absolute right-5 top-[15px] z-[3] flex items-center gap-2.5">
            {card.bonus && <span className="rounded-full px-2 py-[3px] text-[9px] font-medium tracking-[0.18em] text-fg/90 ring-1 ring-inset ring-[#4A4A4A]">BONUS</span>}
            <span className="label text-faint transition-colors duration-700 group-hover:text-muted">{card.numeral}</span>
          </span>
          <motion.div layoutId={`fx-${card.id}`} className="absolute inset-x-[16%] inset-y-[21%] z-[3]">
            <FxCanvas preset={card.preset} speed={hover ? 1.4 : 1} paused={paused} />
          </motion.div>
          <div className="absolute bottom-4 left-5 right-5 z-[3]">
            <p className="max-w-[280px] text-[12px] leading-[1.55] text-muted">{card.desc}</p>
            <p className="num mt-0.5 flex h-[18px] items-center gap-2 text-[11px] text-faint">
              <span className={`inline-block h-1 w-1 rounded-full transition-colors duration-700 ${studied ? 'bg-fg shadow-[0_0_6px_rgba(255,255,255,0.8)]' : 'bg-[#3A3A3A]'}`} />
              {card.minutes} min · {studied ? 'Studied' : 'Not yet studied'}
            </p>
          </div>
        </motion.button>
      )}
    </div>
  );
}
