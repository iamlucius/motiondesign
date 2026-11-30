/** Tiny cumulative-R sparkline (thin white line, faint zero line). */
export function Sparkline({ values, width = 120, height = 32 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return <svg width={width} height={height} />;
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = max - min || 1;
  const x = (i: number) => (i / (values.length - 1)) * (width - 4) + 2;
  const y = (v: number) => height - 3 - ((v - min) / span) * (height - 6);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const last = values[values.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <line x1="2" x2={width - 2} y1={y(0)} y2={y(0)} stroke="#2A2A2A" strokeDasharray="1 3" />
      <path d={d} fill="none" stroke="#EDEDED" strokeOpacity="0.85" strokeWidth="1" strokeLinejoin="round" />
      <circle cx={x(values.length - 1)} cy={y(last)} r="2" fill="#fff" style={{ filter: 'drop-shadow(0 0 3px rgba(255,255,255,0.8))' }} />
    </svg>
  );
}
