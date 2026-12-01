import { motion } from 'framer-motion';
import type { SetupDirection } from '../../db/types';

const ease = [0.22, 1, 0.36, 1] as const;

/**
 * Thin-line schematic: a dealing range with liquidity marks and an arrow
 * showing the draw: 'out' points inside → outside (e.g. IRL → ERL), 'in' the
 * reverse (ERL → IRL), 'none' shows just the range.
 */
export function SetupSchematic({ direction }: { direction: SetupDirection }) {
  const box = { x: 90, y: 46, w: 220, h: 108 };
  // Typed loosely: framer's prop types reject `pathLength` on a shared helper, though it works on every SVG shape.
  const draw = (delay: number, duration = 1.1): object => ({
    initial: { pathLength: 0, opacity: 0 },
    animate: { pathLength: 1, opacity: 1 },
    transition: { pathLength: { delay, duration, ease }, opacity: { delay, duration: 0.2 } },
  });
  const fade = (delay: number): object => ({ initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { delay, duration: 0.7 } });

  // Equal highs above the range (buy-side) and equal lows below (sell-side)
  const highs = [236, 261, 286];
  const lows = [210, 235, 260];
  const fvgs = [
    { x: 128, y: 98, w: 30, h: 14 },
    { x: 214, y: 76, w: 30, h: 12 },
  ];

  const isOut = direction === 'out';
  const hasArrow = direction !== 'none';
  // IRL→ERL: from an internal FVG, up and out through the range high into the equal highs.
  const out = { d: 'M143 105 C 178 96, 212 66, 244 44 S 282 26, 298 26', tip: [298, 26], from: [282, 26] };
  // ERL→IRL: sweep above the equal highs, then back down into the internal FVG.
  const inn = { d: 'M300 24 C 324 26, 326 56, 296 70 S 258 84, 246 83', tip: [246, 83], from: [258, 84] };
  const arrow = isOut ? out : inn;
  const head = (() => {
    const [tx, ty] = arrow.tip;
    const [fx, fy] = arrow.from;
    const l = Math.hypot(tx - fx, ty - fy) || 1;
    const ux = (fx - tx) / l;
    const uy = (fy - ty) / l;
    const a = (28 * Math.PI) / 180;
    const L = 8.5;
    const r1 = [ux * Math.cos(a) - uy * Math.sin(a), ux * Math.sin(a) + uy * Math.cos(a)];
    const r2 = [ux * Math.cos(-a) - uy * Math.sin(-a), ux * Math.sin(-a) + uy * Math.cos(-a)];
    return `M${tx} ${ty} l${(r1[0] * L).toFixed(2)} ${(r1[1] * L).toFixed(2)} M${tx} ${ty} l${(r2[0] * L).toFixed(2)} ${(r2[1] * L).toFixed(2)}`;
  })();

  return (
    <svg viewBox="0 0 400 200" className="h-auto w-full" role="img" aria-label={`Range schematic${hasArrow ? (isOut ? ', drawing from inside to outside' : ', drawing from outside back inside') : ''}`}>
      {/* Range box */}
      <motion.rect x={box.x} y={box.y} width={box.w} height={box.h} fill="none" stroke="#EDEDED" strokeOpacity="0.55" strokeWidth="1" {...draw(0.1, 1.2)} />
      <motion.line x1={box.x} x2={box.x + box.w} y1={box.y + box.h / 2} y2={box.y + box.h / 2} stroke="#EDEDED" strokeOpacity="0.18" strokeDasharray="3 5" {...fade(0.5)} />
      <motion.text x={box.x + box.w + 8} y={box.y + box.h / 2 + 3} fontSize="8" fill="#5A5A5A" letterSpacing="1.5" {...fade(0.6)}>
        EQ
      </motion.text>

      {/* Internal liquidity (FVGs) */}
      {fvgs.map((f, i) => (
        <motion.rect key={i} x={f.x} y={f.y} width={f.w} height={f.h} fill="#EDEDED" fillOpacity="0.06" stroke="#EDEDED" strokeOpacity="0.4" strokeWidth="0.75" {...draw(0.35 + i * 0.1, 0.8)} />
      ))}
      <motion.text x={box.x + 6} y={box.y + box.h - 8} fontSize="8.5" fill="#8C8C8C" letterSpacing="2" {...fade(0.7)}>
        IRL
      </motion.text>

      {/* External liquidity marks */}
      {highs.map((x, i) => (
        <motion.g key={`h${i}`} {...fade(0.5 + i * 0.08)}>
          <line x1={x - 7} x2={x + 7} y1={box.y - 8} y2={box.y - 8} stroke="#EDEDED" strokeOpacity="0.7" />
          <line x1={x - 7} x2={x + 7} y1={box.y - 5} y2={box.y - 5} stroke="#EDEDED" strokeOpacity="0.35" />
        </motion.g>
      ))}
      {lows.map((x, i) => (
        <motion.g key={`l${i}`} {...fade(0.6 + i * 0.08)}>
          <line x1={x - 7} x2={x + 7} y1={box.y + box.h + 5} y2={box.y + box.h + 5} stroke="#EDEDED" strokeOpacity="0.35" />
          <line x1={x - 7} x2={x + 7} y1={box.y + box.h + 8} y2={box.y + box.h + 8} stroke="#EDEDED" strokeOpacity="0.7" />
        </motion.g>
      ))}
      <motion.text x={box.x - 30} y={box.y - 4} fontSize="8.5" fill="#8C8C8C" letterSpacing="2" {...fade(0.7)}>
        ERL
      </motion.text>
      <motion.text x={box.x - 30} y={box.y + box.h + 10} fontSize="8.5" fill="#8C8C8C" letterSpacing="2" {...fade(0.75)}>
        ERL
      </motion.text>

      {hasArrow && (
        <>
      {/* Draw arrow */}
      <motion.path d={arrow.d} fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" {...draw(0.9, 1.4)} style={{ filter: 'drop-shadow(0 0 4px rgba(255,255,255,0.55))' }} />
      <motion.g {...fade(2.1)}>
        <path d={head} stroke="#fff" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      </motion.g>
      {/* Origin dot */}
      <motion.circle cx={isOut ? 143 : 300} cy={isOut ? 105 : 24} r="2.6" fill="#fff" {...fade(0.85)} />
        </>
      )}
    </svg>
  );
}
