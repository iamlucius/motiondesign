/** Very faint serif inscriptions scattered behind the chart (~4% opacity). */
const ITEMS: { text: string; left: string; top: string; size: number; italic?: boolean; rotate?: number }[] = [
  { text: 'Festina lente', left: '6%', top: '2%', size: 88, italic: true },
  { text: 'E = (W × R̄w) − (L × R̄l)', left: '50%', top: '4%', size: 50 },
  { text: 'Memento mori', left: '64%', top: '24%', size: 76, italic: true, rotate: -3 },
  { text: 'MMXXVI', left: '10%', top: '30%', size: 62 },
  { text: 'Fortuna favet patientibus', left: '20%', top: '52%', size: 64, italic: true },
  { text: 'Σ R ÷ n', left: '80%', top: '54%', size: 56 },
  { text: 'XII · IV · IX', left: '46%', top: '72%', size: 46 },
  { text: 'Per aspera ad astra', left: '1%', top: '80%', size: 54, italic: true, rotate: 2 },
  { text: 'σ = √(Σ(R − R̄)² ÷ n)', left: '64%', top: '84%', size: 42 },
  { text: 'Disciplina', left: '36%', top: '16%', size: 48, italic: true },
];

export function LatinBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 select-none overflow-hidden" aria-hidden>
      {ITEMS.map((it, i) => (
        <span
          key={i}
          className="serif-ghost absolute whitespace-nowrap leading-none text-white"
          style={{
            left: it.left,
            top: it.top,
            fontSize: `clamp(${Math.round(it.size * 0.5)}px, ${(it.size / 14).toFixed(2)}vw, ${it.size}px)`,
            fontStyle: it.italic ? 'italic' : 'normal',
            transform: it.rotate ? `rotate(${it.rotate}deg)` : undefined,
            opacity: 0.04,
            zIndex: 0,
          }}
        >
          {it.text}
        </span>
      ))}
    </div>
  );
}
