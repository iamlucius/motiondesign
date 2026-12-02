import { useEffect, useRef, type CSSProperties } from 'react';
import { attachSurface, type FxFactory, type SurfaceHandle } from './engine';
import { presets, type PresetName } from './presets';

interface FxCanvasProps {
  /** A named preset from src/fx/presets, or a custom factory. */
  preset?: PresetName;
  factory?: FxFactory;
  /** Animation speed multiplier (eased). */
  speed?: number;
  paused?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Where pointer events are read from. */
  pointerTarget?: 'canvas' | 'window';
  /** Changing this key rebuilds the instance. */
  rebuildKey?: string | number;
  ariaLabel?: string;
}

/** A canvas bound to the shared FX engine. Sizes itself to its CSS box. */
export function FxCanvas({ preset, factory, speed = 1, paused = false, className, style, pointerTarget = 'canvas', rebuildKey, ariaLabel }: FxCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const handle = useRef<SurfaceHandle | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const make = factory ?? (preset ? presets[preset] : null);
    if (!make) return;
    const h = attachSurface(canvas, make(), { pointerTarget, speed, paused });
    handle.current = h;
    return () => {
      h.dispose();
      handle.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, rebuildKey]);

  useEffect(() => {
    handle.current?.setSpeed(speed);
  }, [speed]);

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
