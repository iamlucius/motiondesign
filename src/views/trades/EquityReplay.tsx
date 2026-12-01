import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Trade } from '../../db/types';
import { buildGeometry, LABEL_H, pointAtS, sAtX, trailPath, type Geometry } from './chartGeometry';
import { useMeasure, useReducedMotion } from '../../lib/hooks';
import { fmtDate, fmtDayNum } from '../../lib/dates';
import { fmtRFixed } from '../../lib/format';
import { AutoHeight } from '../../components/AutoHeight';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeOutSoftBack = (t: number) => {
  const c1 = 1.1;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/** Critically damped follow (Unity-style SmoothDamp). Returns [value, velocity]. */
function smoothDamp(cur: number, target: number, vel: number, smoothTime: number, dt: number): [number, number] {
  const omega = 2 / smoothTime;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = cur - target;
  const temp = (vel + omega * change) * dt;
  let v = (vel - omega * temp) * exp;
  let out = target + (change + temp) * exp;
  if (target - cur > 0 === out > target) {
    out = target;
    v = 0;
  }
  return [out, v];
}

const POP = 0.5; // seconds for a label to pop in
const SETTLE = 1.6; // seconds for it to fade back slightly
const COMET = 170; // px of bright trail behind the head
const R_SMOOTH = 0.22; // seconds — how softly the R counter follows the line

/**
 * The equity curve replay. The pen moves at a constant speed along the line
 * (eased at the start and end), so steep and flat stretches feel even. The
 * header date follows the head; the R counter glides after it on a damped
 * spring. Per-frame updates go straight to the DOM (no React re-render) and
 * the glow uses layered strokes instead of SVG blur filters, so it stays smooth.
 */
export type TradesViewMode = 'chart' | 'calendar';

const ease = [0.22, 1, 0.36, 1] as const;

export function EquityReplay({
  trades,
  view = 'chart',
  onViewChange,
  calendar,
  actions,
}: {
  trades: Trade[];
  view?: TradesViewMode;
  onViewChange?: (v: TradesViewMode) => void;
  /** Rendered in place of the chart when `view` is 'calendar'. */
  calendar?: ReactNode;
  /** Extra header actions, shown beside the Chart | Calendar toggle in both views. */
  actions?: ReactNode;
}) {
  const [boxRef, size] = useMeasure<HTMLDivElement>();
  const tradesRef = useRef(trades);
  tradesRef.current = trades;
  const reduced = useReducedMotion();
  const n = trades.length;
  const compact = size.width < 640;
  const geo = useMemo<Geometry | null>(
    () => (size.width > 0 && size.height > 0 ? buildGeometry(trades, size.width, size.height, compact) : null),
    [trades, size.width, size.height, compact],
  );

  // Slower, calmer replay: ~0.28s per trade, between 6s and 13s.
  const duration = clamp(n * 0.28, 6, 13);

  const [playing, setPlaying] = useState(false);
  const [done, setDone] = useState(false);

  // Mutable animation state (never triggers renders on its own).
  // `extra` = seconds since the pen stopped, so the last labels finish settling.
  const st = useRef({ p: 0, shownR: 0, rVel: 0, playing: false, dragging: false, t0: 0, lastT: 0, raf: 0, done: false, extra: 0 });
  const geoRef = useRef(geo);
  geoRef.current = geo;

  // DOM refs updated every frame
  const clipRect = useRef<SVGRectElement>(null);
  const headG = useRef<SVGGElement>(null);
  const haloRef = useRef<SVGCircleElement>(null);
  const cometWide = useRef<SVGPathElement>(null);
  const cometCore = useRef<SVGPathElement>(null);
  const cometGrad = useRef<SVGLinearGradientElement>(null);
  const dateEl = useRef<HTMLSpanElement>(null);
  const rEl = useRef<HTMLSpanElement>(null);
  const idxEl = useRef<HTMLSpanElement>(null);
  const labelEls = useRef<(SVGGElement | null)[]>([]);
  const dotEls = useRef<(SVGCircleElement | null)[]>([]);

  /** Push the current state into the DOM. */
  const apply = useCallback(() => {
    const g = geoRef.current;
    const c = st.current;
    if (!g) {
      // Chart not measured yet (e.g. opened straight into the calendar): show the totals.
      const t = tradesRef.current;
      const last = t[t.length - 1];
      if (dateEl.current) dateEl.current.textContent = last ? fmtDate(last.date) : '—';
      if (rEl.current) rEl.current.textContent = fmtRFixed(t.reduce((a, x) => a + x.r, 0));
      if (idxEl.current) idxEl.current.textContent = t.length ? `Trade ${t.length} / ${t.length}` : 'No trades yet';
      return;
    }
    const total = g.S[g.S.length - 1] || 0;
    const s = c.p * total;
    const head = pointAtS(g, s);
    const pxPerSec = total / duration || 1;

    clipRect.current?.setAttribute('width', String(Math.max(0, head.x + 0.5)));
    headG.current?.setAttribute('transform', `translate(${head.x.toFixed(2)} ${head.y.toFixed(2)})`);

    const isDone = c.p >= 0.9999;
    if (isDone !== c.done) {
      c.done = isDone;
      setDone(isDone);
    }
    haloRef.current?.setAttribute('opacity', isDone ? '0.55' : '0.95');

    // Comet: bright trailing segment with a gradient from tail → head.
    if (cometCore.current && cometWide.current && cometGrad.current) {
      const visible = !isDone && s > 1;
      const tr = trailPath(g, s, COMET);
      cometCore.current.setAttribute('d', visible ? tr.d : 'M0 0');
      cometWide.current.setAttribute('d', visible ? tr.d : 'M0 0');
      const grad = cometGrad.current;
      grad.setAttribute('x1', tr.tail.x.toFixed(2));
      grad.setAttribute('y1', tr.tail.y.toFixed(2));
      // Avoid a zero-length gradient vector.
      grad.setAttribute('x2', (tr.head.x + (tr.head.x === tr.tail.x && tr.head.y === tr.tail.y ? 0.01 : 0)).toFixed(2));
      grad.setAttribute('y2', tr.head.y.toFixed(2));
    }

    // Labels & trade dots
    let passed = 0;
    for (let k = 1; k < g.points.length; k++) {
      const sk = g.S[k];
      const reached = s >= sk - 0.01;
      if (reached) passed = k;
      const dot = dotEls.current[k];
      if (dot) dot.setAttribute('opacity', reached ? '0.9' : '0');
    }
    for (const l of g.labels) {
      const el = labelEls.current[l.k];
      if (!el) continue;
      const sk = g.S[l.k];
      if (s < sk - 0.01) {
        el.setAttribute('opacity', '0');
        continue;
      }
      const age = (s - sk) / pxPerSec + c.extra;
      const t1 = clamp(age / POP, 0, 1);
      const settled = l.k === g.points.length - 1 ? 0.95 : 0.6;
      const op = t1 < 1 ? easeInOutSine(t1) : 1 - (1 - settled) * clamp((age - POP) / SETTLE, 0, 1);
      const sc = 0.7 + 0.3 * easeOutSoftBack(t1);
      const lift = (1 - easeInOutSine(t1)) * 8 * -l.dir;
      el.setAttribute('opacity', op.toFixed(3));
      const inner = el.lastElementChild as SVGGElement | null;
      inner?.setAttribute('transform', `translate(${l.x.toFixed(2)} ${(l.y + lift).toFixed(2)}) scale(${sc.toFixed(3)})`);
    }

    // Counters
    const firstDay = g.firstDay;
    if (dateEl.current) dateEl.current.textContent = g.points.length > 1 ? fmtDayNum(Math.max(firstDay, Math.floor(head.day))) : '—';
    if (rEl.current) rEl.current.textContent = fmtRFixed(c.shownR);
    if (idxEl.current) {
      const nn = g.points.length - 1;
      idxEl.current.textContent = nn ? `Trade ${String(Math.max(1, passed)).padStart(String(nn).length, '0')} / ${nn}` : 'No trades yet';
    }
  }, [duration]);

  /** Animation loop: advances the replay and the R spring; stops itself when idle. */
  const tick = useCallback(
    (now: number) => {
      const c = st.current;
      const g = geoRef.current;
      const dt = Math.min(0.05, Math.max(0, (now - c.lastT) / 1000));
      c.lastT = now;
      if (c.playing) {
        const q = clamp((now - c.t0) / (duration * 1000), 0, 1);
        c.p = easeInOutSine(q);
        if (q >= 1) {
          c.playing = false;
          setPlaying(false);
        }
      }
      const target = g ? pointAtS(g, c.p * (g.S[g.S.length - 1] || 0)).cum : 0;
      [c.shownR, c.rVel] = smoothDamp(c.shownR, target, c.rVel, R_SMOOTH, dt || 1 / 60);
      let labelsSettling = false;
      if (!c.playing && !c.dragging && c.extra < POP + SETTLE) {
        c.extra += dt;
        labelsSettling = true;
      }
      apply();
      const settling = Math.abs(c.shownR - target) > 0.0005 || Math.abs(c.rVel) > 0.0005;
      if (c.playing || c.dragging || settling || labelsSettling) c.raf = requestAnimationFrame(tick);
      else c.raf = 0;
    },
    [apply, duration],
  );

  const kick = useCallback(() => {
    const c = st.current;
    if (c.raf) return;
    c.lastT = performance.now();
    c.raf = requestAnimationFrame(tick);
  }, [tick]);

  const play = useCallback(() => {
    const c = st.current;
    const g = geoRef.current;
    if (reduced || n === 0 || !g) {
      c.playing = false;
      c.p = 1;
      c.shownR = g ? g.points[g.points.length - 1].cum : 0;
      c.rVel = 0;
      c.extra = 10;
      setPlaying(false);
      apply();
      return;
    }
    c.p = 0;
    c.shownR = 0;
    c.rVel = 0;
    c.extra = 0;
    c.playing = true;
    c.t0 = performance.now();
    setPlaying(true);
    apply();
    kick();
  }, [reduced, n, apply, kick]);

  // Play once when the view opens (after the geometry is known).
  const played = useRef(false);
  useEffect(() => {
    if (!geo || played.current) return;
    played.current = true;
    if (reduced) {
      play();
      return;
    }
    const id = setTimeout(play, 420);
    return () => clearTimeout(id);
  }, [geo, play, reduced]);

  // When trades change after the first play, glide to the end.
  const prevN = useRef(n);
  useEffect(() => {
    if (prevN.current !== n && played.current && !st.current.playing) {
      st.current.p = 1;
      st.current.extra = 10;
      kick();
    }
    prevN.current = n;
  }, [n, kick]);

  // Switching to the calendar finishes any replay in progress.
  useEffect(() => {
    if (view !== 'calendar') return;
    const c = st.current;
    const g = geoRef.current;
    if (!g) return;
    c.playing = false;
    c.p = 1;
    c.extra = 10;
    c.shownR = g.points[g.points.length - 1].cum;
    c.rVel = 0;
    setPlaying(false);
    apply();
  }, [view, apply]);

  // Re-apply after every React render (resize, trades change, state flips).
  useLayoutEffect(() => {
    apply();
  });

  useEffect(() => () => cancelAnimationFrame(st.current.raf), []);

  /* ---------------- scrubbing ---------------- */
  const scrubTo = (clientX: number, svg: SVGSVGElement) => {
    const g = geoRef.current;
    if (!g) return;
    const total = g.S[g.S.length - 1] || 1;
    const x = clientX - svg.getBoundingClientRect().left;
    st.current.p = clamp(sAtX(g, x) / total, 0, 1);
    kick();
  };
  const onPointerDown = (e: React.PointerEvent<SVGRectElement>) => {
    if (!geo || !n) return;
    const c = st.current;
    c.playing = false;
    setPlaying(false);
    c.dragging = true;
    c.extra = 0;
    (e.target as Element).setPointerCapture(e.pointerId);
    scrubTo(e.clientX, e.currentTarget.ownerSVGElement as SVGSVGElement);
  };
  const onPointerMove = (e: React.PointerEvent<SVGRectElement>) => {
    if (!st.current.dragging) return;
    scrubTo(e.clientX, e.currentTarget.ownerSVGElement as SVGSVGElement);
  };
  const onPointerUp = () => {
    st.current.dragging = false;
    kick();
  };

  const uid = useId().replace(/:/g, '');
  const clipId = `clip-${uid}`;
  const areaId = `area-${uid}`;
  const haloId = `halo-${uid}`;
  const cometId = `comet-${uid}`;
  const P = geo?.points ?? [];

  return (
    <div className="relative">
      {/* Counter header */}
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4 px-3 pb-8 pt-10 md:pt-14">
        <div className="min-w-0">
          <p className="label mb-3">{view === 'calendar' || (done && !playing) ? 'Latest trade' : 'Trade date'}</p>
          <p className="num whitespace-nowrap font-extralight leading-[0.9] tracking-tightest text-fg" style={{ fontSize: 'clamp(40px, 6.4vw, 104px)', minWidth: '5.25em' }}>
            <span ref={dateEl}>—</span>
          </p>
          <p className="num mt-3 text-[12px] text-muted">
            <span ref={idxEl} />
          </p>
        </div>
        <div className="mx-2 hidden h-[clamp(52px,6vw,96px)] w-px self-center bg-[#2A2A2A] md:block" />
        <div>
          <p className="label mb-3 text-accent/60">Total R to date</p>
          <p className="num whitespace-nowrap font-extralight leading-[0.9] tracking-tightest text-accent" style={{ fontSize: 'clamp(40px, 6.4vw, 104px)' }}>
            <span ref={rEl}>0.0R</span>
          </p>
          <p className="mt-3 text-[12px] text-muted">Cumulative, in R multiples</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-3 self-end pb-1">
          <div
            className={`flex items-center gap-4 transition-opacity duration-500 ${view === 'chart' ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
            aria-hidden={view !== 'chart'}
          >
            <span className="hidden text-[11px] text-faint lg:inline">Drag the chart to scrub</span>
            <button onClick={play} className="btn-ghost ring-1 ring-inset ring-[#2A2A2A]" disabled={!n} tabIndex={view === 'chart' ? 0 : -1}>
              ↻ Replay
            </button>
          </div>
          {actions}
          {onViewChange && <ViewToggle view={view} onChange={onViewChange} />}
        </div>
      </div>

      <AutoHeight duration={0.75}>
        <AnimatePresence mode="wait" initial={false}>
          {view === 'chart' ? (
            <motion.div
              key="chart"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.4, ease } }}
              transition={{ duration: 0.7, ease }}
            >
              {/* Chart */}
              <div ref={boxRef} className="relative h-[clamp(320px,54vh,600px)] w-full">
                {geo && (
                  <svg width={geo.width} height={geo.height} className="absolute inset-0 select-none overflow-visible" role="img" aria-label="Equity curve, cumulative R by trade date">
                    <defs>
                      <clipPath id={clipId}>
                        <rect ref={clipRect} x={0} y={0} height={geo.height} />
                      </clipPath>
                      <linearGradient id={areaId} x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0" stopColor="#fff" stopOpacity="0.085" />
                        <stop offset="0.7" stopColor="#fff" stopOpacity="0.015" />
                        <stop offset="1" stopColor="#fff" stopOpacity="0" />
                      </linearGradient>
                      <radialGradient id={haloId}>
                        <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
                        <stop offset="0.12" stopColor="#fff" stopOpacity="0.55" />
                        <stop offset="0.3" stopColor="#fff" stopOpacity="0.18" />
                        <stop offset="0.6" stopColor="#fff" stopOpacity="0.05" />
                        <stop offset="1" stopColor="#fff" stopOpacity="0" />
                      </radialGradient>
                      <linearGradient ref={cometGrad} id={cometId} gradientUnits="userSpaceOnUse">
                        <stop offset="0" stopColor="#fff" stopOpacity="0" />
                        <stop offset="1" stopColor="#fff" stopOpacity="1" />
                      </linearGradient>
                    </defs>

                    <Grid geo={geo} />

                    {n > 0 && (
                      <>
                        {/* Area + line, revealed by the clip. Glow = layered translucent strokes (no blur filters). */}
                        <g clipPath={`url(#${clipId})`}>
                          <path d={geo.area} fill={`url(#${areaId})`} />
                          <path d={geo.path} fill="none" stroke="#fff" strokeOpacity="0.035" strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" />
                          <path d={geo.path} fill="none" stroke="#fff" strokeOpacity="0.07" strokeWidth="5.5" strokeLinejoin="round" strokeLinecap="round" />
                          <path d={geo.path} fill="none" stroke="#fff" strokeOpacity="0.16" strokeWidth="2.8" strokeLinejoin="round" />
                          <path d={geo.path} fill="none" stroke="#EDEDED" strokeOpacity="0.92" strokeWidth="1.25" strokeLinejoin="round" />
                        </g>

                        {/* Bright comet just behind the head */}
                        <path ref={cometWide} fill="none" stroke={`url(#${cometId})`} strokeOpacity="0.28" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
                        <path ref={cometCore} fill="none" stroke={`url(#${cometId})`} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />

                        {/* Flat continuation to today once drawn */}
                        {done && P.length > 1 && (
                          <line x1={P[P.length - 1].x} x2={geo.todayX} y1={P[P.length - 1].y} y2={P[P.length - 1].y} stroke="#fff" strokeOpacity="0.18" strokeDasharray="1 4" />
                        )}

                        {/* Trade points + labels (opacity/transform driven per frame) */}
                        <g>
                          {geo.labels.map((l) => {
                            const color = l.positive ? '#F2F0EA' : '#8A8A8A';
                            const leaderEndY = l.y - l.dir * (LABEL_H / 2);
                            return (
                              <g
                                key={l.k}
                                ref={(el) => {
                                  labelEls.current[l.k] = el;
                                }}
                                opacity={0}
                              >
                                {l.level > 0 ? <line x1={l.px} y1={l.py + l.dir * 3} x2={l.x} y2={leaderEndY} stroke={color} strokeOpacity="0.25" strokeWidth="0.75" /> : <g />}
                                <g>
                                  <text textAnchor="middle" dy="0.34em" fontSize="10.5" fill={color} className="num" style={{ fontWeight: 400 }}>
                                    {l.text}
                                  </text>
                                </g>
                              </g>
                            );
                          })}
                          {P.map((p, k) =>
                            k === 0 ? null : (
                              <circle
                                key={k}
                                ref={(el) => {
                                  dotEls.current[k] = el;
                                }}
                                cx={p.x}
                                cy={p.y}
                                r={1.9}
                                fill={(p.trade?.r ?? 0) >= 0 ? '#F2F0EA' : '#8A8A8A'}
                                opacity={0}
                              />
                            ),
                          )}
                        </g>

                        {/* Glowing head */}
                        <g ref={headG} pointerEvents="none">
                          <circle ref={haloRef} r={30} fill={`url(#${haloId})`} />
                          <circle r={2.8} fill="#fff" />
                        </g>
                      </>
                    )}

                    {n === 0 && (
                      <text x={geo.width / 2} y={geo.height / 2} textAnchor="middle" fontSize="13" fill="#5C5C5C">
                        No trades yet — add your first below.
                      </text>
                    )}

                    {/* Scrub surface */}
                    <rect
                      x={geo.m.l - 6}
                      y={0}
                      width={Math.max(0, geo.width - geo.m.l - geo.m.r + 12)}
                      height={geo.height - geo.m.b}
                      fill="transparent"
                      style={{ cursor: n ? 'ew-resize' : 'default', touchAction: 'pan-y' }}
                      onPointerDown={onPointerDown}
                      onPointerMove={onPointerMove}
                      onPointerUp={onPointerUp}
                      onPointerCancel={onPointerUp}
                    />
                  </svg>
                )}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="calendar"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.4, ease } }}
              transition={{ duration: 0.7, ease }}
            >
              {calendar}
            </motion.div>
          )}
        </AnimatePresence>
      </AutoHeight>
    </div>
  );
}

/** Chart | Calendar segmented toggle with a sliding pill. */
function ViewToggle({ view, onChange }: { view: TradesViewMode; onChange: (v: TradesViewMode) => void }) {
  const item = (v: TradesViewMode, label: string, icon: ReactNode) => (
    <button
      type="button"
      role="tab"
      aria-selected={view === v}
      onClick={() => onChange(v)}
      className={`relative z-10 flex w-[104px] items-center justify-center gap-2 rounded-[4px] py-[7px] text-[12px] transition-colors duration-500 ${
        view === v ? 'text-ink' : 'text-muted hover:text-fg'
      }`}
    >
      {icon}
      {label}
    </button>
  );
  return (
    <div className="relative inline-flex rounded-[6px] bg-[#0F0F0F] p-[3px] ring-1 ring-inset ring-[#262626]" role="tablist" aria-label="Trades view">
      <span
        aria-hidden
        className="absolute bottom-[3px] left-[3px] top-[3px] w-[104px] rounded-[4px] bg-fg shadow-[0_0_14px_rgba(255,255,255,0.18)] transition-transform duration-700 ease-calm"
        style={{ transform: view === 'calendar' ? 'translateX(104px)' : 'translateX(0)' }}
      />
      {item(
        'chart',
        'Chart',
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
          <path d="M1.5 12.5 5.5 8l3 2.5 6-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>,
      )}
      {item(
        'calendar',
        'Calendar',
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
          <rect x="1.5" y="2.5" width="13" height="12" rx="1.5" />
          <path d="M1.5 6.5h13M5 1v3M11 1v3" strokeLinecap="round" />
        </svg>,
      )}
    </div>
  );
}

/** Static gridlines and ticks (memoised — never re-rendered during the replay). */
const Grid = memo(function Grid({ geo }: { geo: Geometry }) {
  return (
    <g>
      {geo.yTicks.map((t, i) => (
        <g key={`y${i}`}>
          <line x1={geo.m.l} x2={geo.width - geo.m.r} y1={t.pos} y2={t.pos} stroke={t.major ? '#2C2C2C' : '#191919'} strokeWidth={1} shapeRendering="crispEdges" />
          <text x={geo.m.l - 10} y={t.pos} dy="0.32em" textAnchor="end" className="num" fontSize="10" fill="#5C5C5C">
            {t.label}
          </text>
        </g>
      ))}
      {geo.xTicks.map((t, i) => (
        <g key={`x${i}`}>
          <line x1={t.pos} x2={t.pos} y1={geo.m.t - 8} y2={geo.height - geo.m.b} stroke={t.major ? '#1C1C1C' : '#141414'} strokeWidth={1} shapeRendering="crispEdges" />
          {t.label && (
            <text x={t.pos} y={geo.height - geo.m.b + 18} textAnchor="middle" fontSize="10" fill="#5C5C5C" className="num">
              {t.label}
            </text>
          )}
        </g>
      ))}
      <line x1={geo.m.l} x2={geo.width - geo.m.r} y1={geo.height - geo.m.b} y2={geo.height - geo.m.b} stroke="#262626" shapeRendering="crispEdges" />
      <text x={geo.todayX} y={geo.m.t - 14} textAnchor="end" fontSize="9.5" letterSpacing="0.18em" fill="#4A4A4A">
        TODAY
      </text>
      <line x1={geo.todayX} x2={geo.todayX} y1={geo.m.t - 8} y2={geo.height - geo.m.b} stroke="#2A2A2A" strokeDasharray="2 4" />
    </g>
  );
});
