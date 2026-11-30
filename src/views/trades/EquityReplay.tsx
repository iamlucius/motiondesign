import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Trade } from '../../db/types';
import { buildGeometry, LABEL_H, type Geometry } from './chartGeometry';
import { useElementSize, useReducedMotion } from '../../lib/hooks';
import { fmtDayNum } from '../../lib/dates';
import { fmtRFixed } from '../../lib/format';
import { LatinBackdrop } from './LatinBackdrop';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/**
 * The equity curve replay: draws from the first trade to the latest every
 * time the view opens. The leading point glows; labels pop at each trade;
 * the header date and total R count up in sync. Click-and-drag to scrub.
 */
export function EquityReplay({ trades }: { trades: Trade[] }) {
  const [boxRef, size] = useElementSize<HTMLDivElement>();
  const reduced = useReducedMotion();
  const n = trades.length;
  const compact = size.width < 640;
  const geo = useMemo<Geometry | null>(
    () => (size.width > 0 && size.height > 0 ? buildGeometry(trades, size.width, size.height, compact) : null),
    [trades, size.width, size.height, compact],
  );

  const duration = clamp(n * 0.2, 2.5, 8);
  const secPerTrade = n ? duration / n : 1;
  const [u, setU] = useState(reduced ? n : 0);
  const [playing, setPlaying] = useState(false);
  const raf = useRef(0);
  const played = useRef(false);
  const dragging = useRef(false);

  const play = useCallback(() => {
    cancelAnimationFrame(raf.current);
    if (reduced || n === 0) {
      setU(n);
      setPlaying(false);
      return;
    }
    setPlaying(true);
    const t0 = performance.now();
    const ms = duration * 1000;
    const step = (now: number) => {
      const p = clamp((now - t0) / ms, 0, 1);
      setU(easeInOutSine(p) * n);
      if (p < 1) raf.current = requestAnimationFrame(step);
      else setPlaying(false);
    };
    setU(0);
    raf.current = requestAnimationFrame(step);
  }, [n, duration, reduced]);

  // Play once when the view opens (after the geometry is known).
  useEffect(() => {
    if (!geo || played.current) return;
    played.current = true;
    const id = setTimeout(play, reduced ? 0 : 380);
    return () => clearTimeout(id);
  }, [geo, play, reduced]);

  // When trades change after the first play, snap to the end.
  const prevN = useRef(n);
  useEffect(() => {
    if (prevN.current !== n && played.current && !playing) setU(n);
    prevN.current = n;
  }, [n, playing]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  /* ---------------- scrubbing ---------------- */
  const uFromX = (x: number) => {
    if (!geo) return 0;
    const P = geo.points;
    if (x <= P[0].x) return 0;
    for (let i = 0; i < P.length - 1; i++) {
      if (x >= P[i].x && x <= P[i + 1].x) {
        const span = P[i + 1].x - P[i].x;
        return i + (span > 0 ? (x - P[i].x) / span : 1);
      }
    }
    return n;
  };
  const onPointerDown = (e: React.PointerEvent<SVGRectElement>) => {
    if (!geo || !n) return;
    cancelAnimationFrame(raf.current);
    setPlaying(false);
    dragging.current = true;
    (e.target as Element).setPointerCapture(e.pointerId);
    const rect = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
    setU(uFromX(e.clientX - rect.left));
  };
  const onPointerMove = (e: React.PointerEvent<SVGRectElement>) => {
    if (!dragging.current) return;
    const rect = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
    setU(uFromX(e.clientX - rect.left));
  };
  const onPointerUp = () => {
    dragging.current = false;
  };

  /* ---------------- derived per-frame state ---------------- */
  const P = geo?.points ?? [];
  const i0 = Math.min(Math.floor(u), Math.max(0, P.length - 1));
  const f = u - i0;
  const a = P[i0];
  const b = P[Math.min(i0 + 1, P.length - 1)];
  const head = a && b ? { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, cum: a.cum + (b.cum - a.cum) * f, day: a.day + (b.day - a.day) * f } : null;
  const done = u >= n - 1e-6;
  const firstDay = geo?.firstDay ?? 0;
  const headDay = head ? Math.max(firstDay, Math.floor(head.day)) : firstDay;
  const tradeIdx = Math.min(n, Math.max(n ? 1 : 0, Math.round(u)));

  const uid = useId().replace(/:/g, '');
  const clipId = `clip-${uid}`;
  const glowId = `glow-${uid}`;
  const areaId = `area-${uid}`;
  const haloId = `halo-${uid}`;
  const cometId = `comet-${uid}`;
  const cometMaskId = `cometmask-${uid}`;

  return (
    <div className="relative">
      {/* Counter header */}
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4 px-3 pb-8 pt-10 md:pt-14">
        <div className="min-w-0">
          <p className="label mb-3">{done && !playing ? 'Latest trade' : 'Trade date'}</p>
          <p className="num whitespace-nowrap font-extralight leading-[0.9] tracking-tightest text-fg" style={{ fontSize: 'clamp(40px, 6.4vw, 104px)', minWidth: '5.25em' }}>
            {n ? fmtDayNum(headDay) : '—'}
          </p>
          <p className="num mt-3 text-[12px] text-muted">
            {n ? (
              <>
                Trade {String(tradeIdx).padStart(String(n).length, '0')} / {n}
              </>
            ) : (
              'No trades yet'
            )}
          </p>
        </div>
        <div className="mx-2 hidden h-[clamp(52px,6vw,96px)] w-px self-center bg-[#2A2A2A] md:block" />
        <div>
          <p className="label mb-3 text-[#6f7790]">Total R to date</p>
          <p className="num whitespace-nowrap font-extralight leading-[0.9] tracking-tightest text-accent" style={{ fontSize: 'clamp(40px, 6.4vw, 104px)' }}>
            {fmtRFixed(head?.cum ?? 0)}
          </p>
          <p className="mt-3 text-[12px] text-muted">Cumulative, in R multiples</p>
        </div>
        <div className="ml-auto flex items-center gap-4 self-end pb-1">
          <span className="hidden text-[11px] text-faint sm:inline">Drag the chart to scrub</span>
          <button onClick={play} className="btn-ghost ring-1 ring-inset ring-[#2A2A2A]" disabled={!n}>
            ↻ Replay
          </button>
        </div>
      </div>

      {/* Chart */}
      <div ref={boxRef} className="relative h-[clamp(320px,54vh,600px)] w-full">
        <LatinBackdrop />
        {geo && (
          <svg width={geo.width} height={geo.height} className="absolute inset-0 select-none overflow-visible" role="img" aria-label="Equity curve, cumulative R by trade date">
            <defs>
              <clipPath id={clipId}>
                <rect x={0} y={0} width={head ? head.x + 0.5 : 0} height={geo.height} />
              </clipPath>
              <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3.2" />
              </filter>
              <linearGradient id={areaId} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity="0.085" />
                <stop offset="0.7" stopColor="#fff" stopOpacity="0.015" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
              <radialGradient id={haloId}>
                <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
                <stop offset="0.25" stopColor="#fff" stopOpacity="0.35" />
                <stop offset="0.6" stopColor="#fff" stopOpacity="0.08" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </radialGradient>
              {head && (
                <linearGradient id={cometId} gradientUnits="userSpaceOnUse" x1={head.x - 180} x2={head.x} y1="0" y2="0">
                  <stop offset="0" stopColor="#fff" stopOpacity="0" />
                  <stop offset="1" stopColor="#fff" stopOpacity="1" />
                </linearGradient>
              )}
              <mask id={cometMaskId} maskUnits="userSpaceOnUse" x="0" y="0" width={geo.width} height={geo.height}>
                <rect x={0} y={0} width={geo.width} height={geo.height} fill={`url(#${cometId})`} />
              </mask>
            </defs>

            {/* Gridlines */}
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

            {n > 0 && (
              <>
                {/* Area + line (revealed by the clip) */}
                <g clipPath={`url(#${clipId})`}>
                  <path d={geo.area} fill={`url(#${areaId})`} />
                  <path d={geo.path} fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="3.5" filter={`url(#${glowId})`} />
                  <path d={geo.path} fill="none" stroke="#EDEDED" strokeOpacity="0.92" strokeWidth="1.25" strokeLinejoin="round" />
                  {/* brighter "comet" glow just behind the head */}
                  {!done && (
                    <g mask={`url(#${cometMaskId})`}>
                      <path d={geo.path} fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="5" filter={`url(#${glowId})`} />
                      <path d={geo.path} fill="none" stroke="#fff" strokeWidth="1.6" />
                    </g>
                  )}
                </g>

                {/* Flat continuation to today once drawn */}
                {done && P.length > 1 && (
                  <line x1={P[P.length - 1].x} x2={geo.todayX} y1={P[P.length - 1].y} y2={P[P.length - 1].y} stroke="#fff" strokeOpacity="0.18" strokeDasharray="1 4" />
                )}

                {/* Trade points + labels */}
                <g>
                  {geo.labels.map((l) => {
                    if (u < l.k - 0.001) return null;
                    const age = Math.max(0, (u - l.k) * secPerTrade);
                    const t1 = clamp(age / 0.38, 0, 1);
                    const settledOpacity = l.k === n ? 0.95 : 0.6;
                    const op = t1 < 1 ? t1 : 1 - (1 - settledOpacity) * clamp((age - 0.38) / 1.2, 0, 1);
                    const s = 0.6 + 0.4 * easeOutBack(t1);
                    const lift = (1 - t1) * 7 * -l.dir;
                    const color = l.positive ? '#F2F0EA' : '#8A8A8A';
                    const leaderEndY = l.y - l.dir * (LABEL_H / 2);
                    return (
                      <g key={l.k} opacity={op}>
                        {l.level > 0 && (
                          <line x1={l.px} y1={l.py + l.dir * 3} x2={l.x} y2={leaderEndY} stroke={color} strokeOpacity="0.25" strokeWidth="0.75" />
                        )}
                        <g transform={`translate(${l.x} ${l.y + lift}) scale(${s})`}>
                          <text textAnchor="middle" dy="0.34em" fontSize="10.5" fill={color} className="num" style={{ fontWeight: 400 }}>
                            {l.text}
                          </text>
                        </g>
                      </g>
                    );
                  })}
                  {P.slice(1).map((p, i) => {
                    const k = i + 1;
                    if (u < k - 0.001) return null;
                    const pos = (p.trade?.r ?? 0) >= 0;
                    return <circle key={k} cx={p.x} cy={p.y} r={1.9} fill={pos ? '#F2F0EA' : '#8A8A8A'} opacity={0.9} />;
                  })}
                </g>

                {/* Glowing head */}
                {head && (
                  <g pointerEvents="none">
                    <circle cx={head.x} cy={head.y} r={26} fill={`url(#${haloId})`} opacity={done ? 0.55 : 0.95} />
                    <circle cx={head.x} cy={head.y} r={6} fill="#fff" opacity={0.35} filter={`url(#${glowId})`} />
                    <circle cx={head.x} cy={head.y} r={2.8} fill="#fff" />
                  </g>
                )}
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
    </div>
  );
}
