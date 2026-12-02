import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

/**
 * A single-line display title that sizes itself to fit its container's width
 * (between `min` and `max` px), so any name stays inside its grid box.
 */
export function FitTitle({
  text,
  min = 44,
  max = 188,
  className = '',
  style,
}: {
  text: string;
  min?: number;
  max?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState(max);

  useLayoutEffect(() => {
    const el = wrap.current;
    const p = probe.current;
    if (!el || !p) return;
    const fit = () => {
      const avail = el.clientWidth;
      const at100 = p.getBoundingClientRect().width; // width of the text at 100px
      if (!avail || !at100) return;
      // 0.96 leaves room for the italic overhang of the last glyph.
      setSize(Math.max(min, Math.min(max, Math.floor(((avail * 0.96) / at100) * 100))));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    void document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  }, [text, min, max]);

  return (
    <div ref={wrap} className="relative w-full">
      <span ref={probe} aria-hidden className={`pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap ${className}`} style={{ ...style, fontSize: 100 }}>
        {text}
      </span>
      <h1 className={`whitespace-nowrap ${className}`} style={{ ...style, fontSize: size }}>
        {text}
      </h1>
    </div>
  );
}
