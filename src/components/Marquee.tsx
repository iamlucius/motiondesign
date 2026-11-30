const PHRASE = 'LUCIUS · DISCIPLINE · PATIENCE · EXECUTION · ';

/** Giant faded, outlined marquee that scrolls slowly along the bottom of the hub. */
export function Marquee({ className = '' }: { className?: string }) {
  const chunk = PHRASE.repeat(2);
  return (
    <div className={`pointer-events-none select-none overflow-hidden ${className}`} aria-hidden>
      <div className="marquee-track flex w-max whitespace-nowrap">
        {[0, 1].map((i) => (
          <span
            key={i}
            className="outline-text pr-[0.3em] font-sans font-light leading-none tracking-tightest"
            style={{ fontSize: 'clamp(72px, 9.5vw, 156px)' }}
          >
            {chunk}
          </span>
        ))}
      </div>
    </div>
  );
}
