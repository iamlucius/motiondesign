/** Monogram — a thin-stroke circle, a serif initial and a laurel. */
export function Monogram({ size = 64, className = '', letter = 'L' }: { size?: number; className?: string; letter?: string }) {
  const ch = (letter.trim()[0] ?? 'L').toUpperCase();
  const leaves = (side: 1 | -1) => {
    const out = [];
    for (let i = 0; i < 7; i++) {
      // Leaves follow the lower arc of the circle.
      const a = Math.PI / 2 + side * (0.35 + i * 0.2);
      const r = 37;
      const x = 50 + Math.cos(a) * r;
      const y = 50 + Math.sin(a) * r;
      const rot = (a * 180) / Math.PI + (side === 1 ? 60 : 120);
      out.push(<ellipse key={i} cx={x} cy={y} rx={4.2} ry={1.5} transform={`rotate(${rot} ${x} ${y})`} fill="none" stroke="currentColor" strokeWidth={0.6} />);
    }
    return out;
  };
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-label={`${ch} monogram`} role="img">
      <circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" strokeWidth="0.8" />
      <circle cx="50" cy="50" r="43.5" fill="none" stroke="currentColor" strokeWidth="0.35" opacity="0.5" />
      {/* Initial */}
      {ch === 'L' ? (
        <>
          <path d="M43 29 V67 H62" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="square" />
          <path d="M39 29 H47 M62 63.5 V67" fill="none" stroke="currentColor" strokeWidth="0.9" />
        </>
      ) : (
        <text x="50" y="52" textAnchor="middle" dominantBaseline="central" fill="currentColor" fontFamily="'Cormorant Garamond', Georgia, serif" fontWeight="300" fontSize="46">
          {ch}
        </text>
      )}
      {/* Laurel */}
      <g opacity="0.85">
        <path d="M50 87 A37 37 0 0 1 22 70" fill="none" stroke="currentColor" strokeWidth="0.5" />
        <path d="M50 87 A37 37 0 0 0 78 70" fill="none" stroke="currentColor" strokeWidth="0.5" />
        {leaves(1)}
        {leaves(-1)}
      </g>
    </svg>
  );
}
