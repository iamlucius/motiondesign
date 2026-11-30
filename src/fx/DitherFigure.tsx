import { useEffect, useRef, type CSSProperties } from 'react';
import { attachSurface, type SurfaceHandle } from './engine';
import { ditherFigureFx, type DitherFxOptions, type DitherMode } from './ditherFigure';
import type { Align, Fallback, Fit } from './dither';
import type { ColumnOptions } from './column';

export interface DitherFigureProps {
  /**
   * Image URL(s). Bare names are probed for .png/.webp/.jpg/.jpeg, e.g.
   * "/figures/column-1". The first that loads wins.
   */
  src?: string | string[];
  mode?: DitherMode;
  /** What to draw if no image is found. */
  fallback?: Fallback;
  column?: ColumnOptions;
  bustAngle?: number;
  /** Crop of the source image, normalised [x, y, width, height]. */
  crop?: [number, number, number, number];
  /** Cursor push radius in px. */
  pushRadius?: number;
  /** Seconds for the assemble-in. */
  assembleDuration?: number;
  cell?: number;
  fit?: Fit;
  align?: Align;
  assemble?: boolean;
  delay?: number;
  interactive?: boolean;
  contrast?: number;
  gamma?: number;
  invert?: boolean;
  edgeFade?: number;
  flicker?: number;
  paused?: boolean;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
}

/**
 * <DitherFigure src mode="dots|ascii" />
 *
 * Loads a greyscale image, applies ordered (Bayer 4×4) dithering and draws it
 * as small white dots or ASCII glyphs. Assembles from scattered dots on first
 * load, flickers ~2% of dots per frame and gently pushes away from the cursor.
 * Falls back to a procedural fluted column (or bust) when no image exists.
 */
export function DitherFigure({ paused = false, className, style, ariaLabel, ...opts }: DitherFigureProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const handle = useRef<SurfaceHandle | null>(null);
  // Options are plain data: serialise them so the effect only rebuilds on a real change.
  const key = JSON.stringify(opts);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const o: DitherFxOptions = JSON.parse(key);
    const h = attachSurface(canvas, ditherFigureFx(o), { pointerTarget: 'window', paused });
    handle.current = h;
    return () => {
      h.dispose();
      handle.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    handle.current?.setPaused(paused);
  }, [paused]);

  return (
    <canvas
      ref={ref}
      className={className}
      style={{ display: 'block', width: '100%', height: '100%', ...style }}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
    />
  );
}
