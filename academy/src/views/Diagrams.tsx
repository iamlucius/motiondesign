import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import type { LessonId } from '../lessons/ids';

/**
 * Thin-line figures for each lesson, drawn in on mount (Framer pathLength),
 * in the same style as the hub's setup schematic.
 */

const ease = [0.22, 1, 0.36, 1] as const;
const FG = '#EDEDED';

// Typed loosely: framer's prop types reject `pathLength` on a shared helper, though it works on every SVG shape.
const draw = (delay: number, duration = 1.1): object => ({
  initial: { pathLength: 0, opacity: 0 },
  animate: { pathLength: 1, opacity: 1 },
  transition: { pathLength: { delay, duration, ease }, opacity: { delay, duration: 0.2 } },
});
const fade = (delay: number): object => ({ initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { delay, duration: 0.7 } });

const glow = { filter: 'drop-shadow(0 0 4px rgba(255,255,255,0.55))' };

function Label({ x, y, children, d = 0.6, anchor = 'start', bright = false, size = 8 }: { x: number; y: number; children: ReactNode; d?: number; anchor?: 'start' | 'middle' | 'end'; bright?: boolean; size?: number }) {
  return (
    <motion.text x={x} y={y} fontSize={size} fill={bright ? '#8C8C8C' : '#5A5A5A'} letterSpacing={bright ? 2 : 1.5} textAnchor={anchor} {...fade(d)}>
      {children}
    </motion.text>
  );
}

function Dotted({ x1, y1, x2, y2, d = 0.5, o = 0.35, dash = '2 4' }: { x1: number; y1: number; x2: number; y2: number; d?: number; o?: number; dash?: string }) {
  return <motion.line x1={x1} y1={y1} x2={x2} y2={y2} stroke={FG} strokeOpacity={o} strokeDasharray={dash} {...fade(d)} />;
}

/** The glowing price path, with an arrow head on its last segment. */
function Price({ pts, d = 0.9, dur = 1.6, arrow = true, dashed = false, o = 1 }: { pts: [number, number][]; d?: number; dur?: number; arrow?: boolean; dashed?: boolean; o?: number }) {
  const path = `M${pts.map((p) => p.join(' ')).join(' L')}`;
  const [tx, ty] = pts[pts.length - 1];
  const [fx, fy] = pts[pts.length - 2];
  const l = Math.hypot(tx - fx, ty - fy) || 1;
  const ux = (fx - tx) / l;
  const uy = (fy - ty) / l;
  const a = (28 * Math.PI) / 180;
  const L = 8;
  const r1 = [ux * Math.cos(a) - uy * Math.sin(a), ux * Math.sin(a) + uy * Math.cos(a)];
  const r2 = [ux * Math.cos(-a) - uy * Math.sin(-a), ux * Math.sin(-a) + uy * Math.cos(-a)];
  const head = `M${tx} ${ty} l${(r1[0] * L).toFixed(2)} ${(r1[1] * L).toFixed(2)} M${tx} ${ty} l${(r2[0] * L).toFixed(2)} ${(r2[1] * L).toFixed(2)}`;
  return (
    <>
      <motion.path
        d={path}
        fill="none"
        stroke="#fff"
        strokeOpacity={o}
        strokeWidth={dashed ? 1 : 1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={dashed ? '3 4' : undefined}
        style={dashed ? undefined : glow}
        {...draw(d, dur)}
      />
      {arrow && (
        <motion.g {...fade(d + dur - 0.1)}>
          <path d={head} stroke="#fff" strokeOpacity={o} strokeWidth={dashed ? 1 : 1.4} strokeLinecap="round" fill="none" />
        </motion.g>
      )}
    </>
  );
}

function Dot({ x, y, d = 0.8, r = 2.6 }: { x: number; y: number; d?: number; r?: number }) {
  return <motion.circle cx={x} cy={y} r={r} fill="#fff" {...fade(d)} style={glow} />;
}

function Gap({ x, y, w, h, d = 0.4, o = 0.4 }: { x: number; y: number; w: number; h: number; d?: number; o?: number }) {
  return <motion.rect x={x} y={y} width={w} height={h} fill={FG} fillOpacity="0.06" stroke={FG} strokeOpacity={o} strokeWidth="0.75" {...draw(d, 0.8)} />;
}

function EqualMarks({ xs, y, below = false, d = 0.5 }: { xs: number[]; y: number; below?: boolean; d?: number }) {
  return (
    <>
      {xs.map((x, i) => (
        <motion.g key={i} {...fade(d + i * 0.08)}>
          <line x1={x - 7} x2={x + 7} y1={below ? y + 3 : y} y2={below ? y + 3 : y} stroke={FG} strokeOpacity={below ? 0.7 : 0.7} />
          <line x1={x - 7} x2={x + 7} y1={below ? y : y + 3} y2={below ? y : y + 3} stroke={FG} strokeOpacity="0.35" />
        </motion.g>
      ))}
    </>
  );
}

function Reticle({ x, y, d }: { x: number; y: number; d: number }) {
  return (
    <motion.g {...fade(d)}>
      <circle cx={x} cy={y} r="8" fill="none" stroke="#fff" strokeOpacity="0.85" />
      <path d={`M${x} ${y - 11} v-4 M${x} ${y + 11} v4 M${x - 11} ${y} h-4 M${x + 11} ${y} h4`} stroke="#fff" strokeOpacity="0.85" />
    </motion.g>
  );
}

/* ----------------------------------------------------------------------------
 * The figures
 * ------------------------------------------------------------------------- */

function InternalFig() {
  const box = { x: 86, y: 44, w: 236, h: 128 };
  return (
    <>
      <motion.rect x={box.x} y={box.y} width={box.w} height={box.h} fill="none" stroke={FG} strokeOpacity="0.55" {...draw(0.1, 1.2)} />
      <Dotted x1={box.x} y1={box.y + box.h / 2} x2={box.x + box.w} y2={box.y + box.h / 2} d={0.5} o={0.25} dash="3 5" />
      <Label x={box.x + box.w + 8} y={box.y + box.h / 2 + 3}>
        EQ 50%
      </Label>
      <Label x={box.x + box.w - 6} y={box.y + 14} anchor="end">
        PREMIUM
      </Label>
      <Label x={box.x + box.w - 6} y={box.y + box.h - 8} anchor="end">
        DISCOUNT
      </Label>
      <Label x={box.x + 6} y={box.y + box.h - 8} bright d={0.7}>
        IRL
      </Label>

      <Gap x={128} y={118} w={36} h={15} d={0.35} />
      <Label x={128} y={145} d={0.6}>
        FVG
      </Label>
      <Gap x={236} y={78} w={34} h={13} d={0.45} />
      <Label x={236} y={73} d={0.65}>
        FVG
      </Label>
      <motion.rect x={186} y={134} width={14} height={22} fill={FG} fillOpacity="0.12" stroke={FG} strokeOpacity="0.4" strokeWidth="0.75" {...draw(0.5, 0.8)} />
      <Label x={204} y={152} d={0.7}>
        OB
      </Label>

      <EqualMarks xs={[244, 269, 294]} y={box.y - 9} d={0.5} />
      <EqualMarks xs={[136, 161, 186]} y={box.y + box.h + 5} below d={0.6} />
      <Label x={box.x - 34} y={box.y - 5} bright d={0.7}>
        ERL
      </Label>
      <Label x={box.x - 34} y={box.y + box.h + 10} bright d={0.75}>
        ERL
      </Label>

      <Price
        pts={[
          [96, 58],
          [116, 96],
          [124, 88],
          [144, 127],
          [160, 102],
          [172, 110],
          [204, 72],
          [216, 82],
          [250, 36],
        ]}
        d={0.9}
        dur={1.7}
      />
      <Dot x={144} y={127} d={1.4} r={2.4} />
    </>
  );
}

function ExternalFig() {
  const bsl = 70;
  const ssl = 121;
  return (
    <>
      <Dotted x1={128} y1={bsl} x2={372} y2={bsl} d={0.3} o={0.45} />
      <Dotted x1={156} y1={ssl} x2={380} y2={ssl} d={0.35} o={0.45} />
      <EqualMarks xs={[140, 205]} y={bsl - 2} d={0.5} />
      <EqualMarks xs={[168, 232]} y={ssl - 1} below d={0.55} />
      {/* Resting orders above the highs */}
      <motion.g {...fade(0.6)}>
        {Array.from({ length: 44 }, (_, i) => (
          <circle key={i} cx={150 + ((i * 37) % 138)} cy={bsl - 4 - ((i * 13) % 8)} r={0.75} fill={FG} fillOpacity={0.2 + ((i * 7) % 5) / 10} />
        ))}
      </motion.g>
      <Label x={372} y={bsl - 6} anchor="end" bright d={0.7}>
        BSL
      </Label>
      <Label x={380} y={ssl + 12} anchor="end" bright d={0.75}>
        SSL
      </Label>
      <Label x={140} y={bsl - 16} anchor="middle" d={0.8}>
        EQUAL HIGHS
      </Label>
      <Label x={200} y={ssl + 16} anchor="middle" d={0.85}>
        EQUAL LOWS
      </Label>

      <Price
        pts={[
          [30, 162],
          [70, 112],
          [95, 136],
          [140, bsl + 1],
          [168, ssl - 3],
          [205, bsl + 1],
          [232, ssl],
          [258, 100],
          [290, 44],
          [300, 92],
          [318, 104],
          [362, 182],
        ]}
        d={0.9}
        dur={2}
      />
      <Label x={290} y={34} anchor="middle" bright d={2}>
        SWEEP
      </Label>
      <Dot x={290} y={44} d={1.9} r={2.4} />
      <Label x={350} y={196} anchor="end" d={2.6}>
        DRAW ON SSL
      </Label>
    </>
  );
}

function SmtFig() {
  return (
    <>
      <Label x={24} y={22} bright d={0.2}>
        EURUSD
      </Label>
      <Label x={24} y={124} bright d={0.25}>
        GBPUSD
      </Label>
      <Dotted x1={20} y1={108} x2={380} y2={108} d={0.3} o={0.18} dash="3 5" />

      <Price
        pts={[
          [30, 86],
          [72, 64],
          [100, 80],
          [150, 44],
          [186, 68],
          [232, 32],
          [262, 60],
          [304, 92],
          [366, 96],
        ]}
        d={0.5}
        dur={1.8}
      />
      <Price
        pts={[
          [30, 190],
          [72, 168],
          [100, 184],
          [150, 140],
          [186, 166],
          [232, 154],
          [262, 172],
          [304, 200],
          [366, 204],
        ]}
        d={0.6}
        dur={1.8}
      />

      {/* Highs joined within each market */}
      <motion.line x1={150} y1={44} x2={232} y2={32} stroke={FG} strokeOpacity="0.6" strokeDasharray="3 4" {...draw(2.3, 0.7)} />
      <motion.line x1={150} y1={140} x2={232} y2={154} stroke={FG} strokeOpacity="0.6" strokeDasharray="3 4" {...draw(2.4, 0.7)} />
      <Label x={240} y={28} bright d={2.7}>
        HIGHER HIGH
      </Label>
      <Label x={240} y={158} bright d={2.8}>
        LOWER HIGH
      </Label>
      {/* The crack in correlation */}
      <motion.line x1={232} y1={36} x2={232} y2={150} stroke={FG} strokeOpacity="0.45" strokeDasharray="1 3" {...draw(3, 0.8)} />
      <Label x={238} y={104} d={3.3}>
        SMT DIVERGENCE
      </Label>
      <Dot x={232} y={32} d={2.6} r={2.2} />
      <Dot x={232} y={154} d={2.7} r={2.2} />
    </>
  );
}

function EntryFig() {
  return (
    <>
      <Dotted x1={100} y1={64} x2={196} y2={64} d={0.3} o={0.4} />
      <Label x={100} y={58} d={0.5}>
        OLD HIGH
      </Label>
      <Dotted x1={124} y1={104} x2={228} y2={104} d={0.35} o={0.4} />
      <Label x={138} y={117} bright d={2}>
        MSS
      </Label>
      <Gap x={182} y={76} w={112} h={20} d={1.8} />
      <Label x={298} y={89} d={2.1}>
        FVG
      </Label>

      <Price
        pts={[
          [24, 152],
          [60, 112],
          [80, 126],
          [100, 64],
          [124, 104],
          [150, 82],
          [170, 42],
          [206, 128],
          [222, 118],
          [246, 86],
          [300, 150],
          [358, 184],
        ]}
        d={0.6}
        dur={2.2}
      />
      <Label x={170} y={32} anchor="middle" bright d={1.5}>
        SWEEP
      </Label>
      <Reticle x={246} y={86} d={2.4} />
      <Label x={246} y={64} anchor="middle" bright d={2.5}>
        ENTRY
      </Label>
      <Dotted x1={170} y1={36} x2={330} y2={36} d={2.6} o={0.5} />
      <Label x={334} y={39} d={2.7}>
        STOP
      </Label>
      <Dotted x1={232} y1={186} x2={372} y2={186} d={2.8} o={0.5} />
      <Label x={226} y={189} anchor="end" d={2.9}>
        TARGET
      </Label>
    </>
  );
}

function InvalidationFig() {
  return (
    <>
      <Gap x={182} y={76} w={112} h={20} d={0.4} />
      <Label x={298} y={89} d={0.6}>
        FVG
      </Label>
      <Price
        pts={[
          [24, 152],
          [60, 112],
          [80, 126],
          [100, 64],
          [124, 104],
          [150, 82],
          [170, 46],
          [206, 128],
          [222, 118],
          [246, 86],
          [300, 150],
          [340, 170],
        ]}
        d={0.5}
        dur={2}
        arrow
      />
      <Dot x={246} y={86} d={2} r={2.4} />
      {/* The level that proves the idea wrong */}
      <motion.line x1={150} y1={36} x2={372} y2={36} stroke="#fff" strokeOpacity="0.8" strokeDasharray="4 3" {...draw(2.2, 0.9)} />
      <Label x={372} y={28} anchor="end" bright d={2.5}>
        INVALIDATION · STOP
      </Label>
      <Label x={162} y={48} anchor="end" d={2.5}>
        SWEEP HIGH
      </Label>

      {/* The other path: closes through the gap and the level */}
      <Price
        pts={[
          [246, 86],
          [258, 70],
          [266, 78],
          [286, 22],
        ]}
        d={2.8}
        dur={0.9}
        dashed
        o={0.55}
        arrow={false}
      />
      <motion.path d="M276 30 l8 8 M284 30 l-8 8" stroke="#fff" strokeWidth="1.3" style={glow} {...fade(3.6)} />
      <Label x={298} y={58} d={3.7}>
        CLOSE ABOVE
      </Label>
      <Label x={298} y={69} d={3.75}>
        = IDEA WRONG
      </Label>

      {/* Time */}
      <Dotted x1={384} y1={84} x2={384} y2={200} d={3.9} o={0.3} dash="1 3" />
      <Label x={378} y={200} anchor="end" d={4}>
        SESSION END
      </Label>
    </>
  );
}

function TimeframesFig() {
  const panels = [
    { x: 12, label: 'DAILY · BIAS' },
    { x: 145, label: '1H · AREA' },
    { x: 278, label: '5M · TRIGGER' },
  ];
  const y = 36;
  const h = 156;
  const w = 110;
  return (
    <>
      {panels.map((p, i) => (
        <motion.g key={p.label}>
          <motion.rect x={p.x} y={y} width={w} height={h} fill="none" stroke={FG} strokeOpacity="0.3" {...draw(0.1 + i * 0.15, 1)} />
          <Label x={p.x} y={y - 9} bright d={0.3 + i * 0.15}>
            {p.label}
          </Label>
        </motion.g>
      ))}
      {/* Zoom boxes and their connectors */}
      <motion.rect x={90} y={50} width={28} height={36} fill={FG} fillOpacity="0.05" stroke="#fff" strokeOpacity="0.7" {...draw(1.6, 0.6)} />
      <Dotted x1={118} y1={50} x2={145} y2={y} d={1.9} o={0.3} />
      <Dotted x1={118} y1={86} x2={145} y2={y + h} d={1.9} o={0.3} />
      <motion.rect x={222} y={78} width={30} height={30} fill={FG} fillOpacity="0.05" stroke="#fff" strokeOpacity="0.7" {...draw(2.7, 0.6)} />
      <Dotted x1={252} y1={78} x2={278} y2={y} d={3} o={0.3} />
      <Dotted x1={252} y1={108} x2={278} y2={y + h} d={3} o={0.3} />

      <Price
        pts={[
          [20, 174],
          [40, 140],
          [52, 152],
          [72, 104],
          [84, 116],
          [102, 60],
          [114, 80],
        ]}
        d={0.6}
        dur={1}
      />
      <Label x={20} y={y + 14} d={1.2}>
        PREMIUM
      </Label>
      <Price
        pts={[
          [152, 176],
          [170, 128],
          [182, 142],
          [204, 74],
          [216, 104],
          [228, 84],
          [246, 150],
        ]}
        d={1.9}
        dur={1}
      />
      <Gap x={220} y={88} w={30} h={10} d={2.4} o={0.6} />
      <Price
        pts={[
          [284, 150],
          [298, 116],
          [310, 128],
          [326, 56],
          [344, 136],
          [356, 124],
          [366, 96],
          [384, 182],
        ]}
        d={3.1}
        dur={1.2}
      />
      <Dotted x1={310} y1={128} x2={352} y2={128} d={3.6} o={0.45} />
      <Label x={312} y={140} d={3.8}>
        MSS
      </Label>
      <Label x={326} y={48} anchor="middle" d={3.6}>
        SWEEP
      </Label>
      <Reticle x={366} y={96} d={4} />
    </>
  );
}

function RiskFig() {
  const x0 = 140;
  const x1 = 330;
  const entry = 130;
  const r = 30;
  return (
    <>
      <motion.rect x={x0} y={entry - r * 3} width={x1 - x0} height={r * 3} fill={FG} fillOpacity="0.06" stroke={FG} strokeOpacity="0.5" strokeWidth="0.75" {...draw(0.2, 1)} />
      <motion.rect x={x0} y={entry} width={x1 - x0} height={r} fill={FG} fillOpacity="0.025" stroke={FG} strokeOpacity="0.35" strokeWidth="0.75" {...draw(0.35, 0.8)} />
      <motion.line x1={x0} x2={x1} y1={entry} y2={entry} stroke="#fff" strokeOpacity="0.85" {...draw(0.5, 0.8)} />
      {[1, 2].map((k) => (
        <Dotted key={k} x1={x0} y1={entry - r * k} x2={x1} y2={entry - r * k} d={0.7} o={0.15} dash="2 5" />
      ))}
      {['+1R', '+2R', '+3R'].map((t, i) => (
        <Label key={t} x={x1 + 8} y={entry - r * (i + 1) + 3} d={0.8 + i * 0.08}>
          {t}
        </Label>
      ))}
      <Label x={x1 + 8} y={entry + r + 3} d={0.9}>
        −1R
      </Label>
      <Label x={x1 - 8} y={entry - r * 3 + 14} anchor="end" bright d={1}>
        TARGET
      </Label>
      <Label x={x1 - 8} y={entry + r - 9} anchor="end" bright d={1.05}>
        STOP
      </Label>
      <Label x={x0 - 8} y={entry - 9} anchor="end" bright d={1.1}>
        ENTRY
      </Label>
      <Price
        pts={[
          [34, 152],
          [64, 118],
          [92, 140],
          [x0, entry],
          [168, 112],
          [184, 124],
          [218, 86],
          [236, 98],
          [266, 52],
          [290, entry - r * 3],
        ]}
        d={1.2}
        dur={1.8}
      />
      <Dot x={x0} y={entry} d={1.7} r={2.4} />
    </>
  );
}

function FundedFig() {
  const target = 40;
  const start = 120;
  const floor = 200;
  const phases = ['PHASE 1', 'PHASE 2', 'FUNDED', 'PAYOUT'];
  return (
    <>
      <motion.line x1={40} x2={380} y1={target} y2={target} stroke="#fff" strokeOpacity="0.75" strokeDasharray="4 3" {...draw(0.2, 1)} />
      <Label x={40} y={target - 7} bright d={0.5}>
        PROFIT TARGET +10%
      </Label>
      <Dotted x1={40} y1={start} x2={380} y2={start} d={0.3} o={0.25} dash="2 5" />
      <Label x={380} y={start + 12} anchor="end" d={0.5}>
        START
      </Label>
      <motion.line x1={40} x2={380} y1={floor} y2={floor} stroke={FG} strokeOpacity="0.5" strokeDasharray="4 3" {...draw(0.35, 1)} />
      <Label x={40} y={floor - 6} bright d={0.6}>
        MAX DRAWDOWN −10%
      </Label>
      {/* Daily loss bracket */}
      <motion.path d="M232 88 h6 v40 h-6" fill="none" stroke={FG} strokeOpacity="0.45" {...draw(2.2, 0.6)} />
      <Label x={244} y={114} d={2.5}>
        DAILY LIMIT −5%
      </Label>

      <Price
        pts={[
          [40, start],
          [68, 112],
          [88, 128],
          [118, 102],
          [138, 116],
          [168, 90],
          [190, 100],
          [220, 78],
          [236, 92],
          [268, 64],
          [290, 72],
          [322, 48],
          [346, target],
        ]}
        d={0.8}
        dur={2}
        arrow={false}
      />
      <motion.g {...fade(2.8)}>
        <path d="M346 30 Q347.6 38.4 356 40 Q347.6 41.6 346 50 Q344.4 41.6 336 40 Q344.4 38.4 346 30 Z" fill="#fff" style={glow} />
      </motion.g>
      <Label x={362} y={30} anchor="end" bright d={3}>
        PASSED
      </Label>

      {/* The path to a payout */}
      <motion.line x1={70} x2={330} y1={228} y2={228} stroke={FG} strokeOpacity="0.2" {...draw(3.1, 1)} />
      {phases.map((p, i) => (
        <motion.g key={p} {...fade(3.2 + i * 0.15)}>
          <circle cx={70 + i * (260 / 3)} cy={228} r={i === 3 ? 2.6 : 2} fill={i === 3 ? '#fff' : '#0E0E0E'} stroke="#fff" strokeOpacity={0.8} style={i === 3 ? glow : undefined} />
        </motion.g>
      ))}
      {phases.map((p, i) => (
        <Label key={`l${p}`} x={70 + i * (260 / 3)} y={220} anchor="middle" d={3.3 + i * 0.15} size={7}>
          {p}
        </Label>
      ))}
    </>
  );
}

const FIGS: Record<LessonId, { view: string; el: () => JSX.Element; label: string }> = {
  'internal-liquidity': { view: '0 0 400 210', el: InternalFig, label: 'A dealing range with fair value gaps inside it' },
  'external-liquidity': { view: '0 0 400 210', el: ExternalFig, label: 'Equal highs swept, then a draw on sell-side liquidity' },
  confluence: { view: '0 0 400 214', el: SmtFig, label: 'Bearish SMT divergence between two correlated pairs' },
  'entry-points': { view: '0 0 400 200', el: EntryFig, label: 'Sweep, displacement, structure shift and entry in the gap' },
  'invalidation-points': { view: '0 0 400 210', el: InvalidationFig, label: 'Invalidation above the sweep high' },
  'timeframe-alignment': { view: '0 0 400 204', el: TimeframesFig, label: 'Daily bias, hourly area, five-minute trigger' },
  'risk-management': { view: '0 0 400 200', el: RiskFig, label: 'A one to three reward-to-risk position' },
  'getting-funded': { view: '0 0 400 236', el: FundedFig, label: 'An evaluation reaching its profit target above the drawdown floor' },
};

export function LessonFigure({ id }: { id: LessonId }) {
  const f = FIGS[id];
  const El = f.el;
  return (
    <svg viewBox={f.view} className="h-auto w-full overflow-visible" role="img" aria-label={f.label}>
      <El />
    </svg>
  );
}
