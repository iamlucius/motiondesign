import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { DitherFigure } from '../fx/DitherFigure';
import { useElementSize, useImageUrl, useReducedMotion } from '../lib/hooks';
import type { HomeImage } from '../db/types';

/** Default image and where its two hands separate (the gap between the fingertips). */
const DEFAULT_IMAGE = { src: '/figures/creation-of-adam.jpg', width: 1500, height: 500, split: 764 / 1500, tipY: 290 / 500 };

const doorEase = [0.76, 0, 0.24, 1] as const;
const calm = [0.22, 1, 0.36, 1] as const;

/**
 * The home screen: the dithered Creation of Adam arms meet in the middle under
 * a faint "Trading Hub". Click (or Enter) and the arms slide apart to opposite
 * sides like two doors, revealing the hub beneath. `open` controls the state;
 * setting it back to false closes the doors again.
 */
export function Home({ open, onEnter, title = 'Trading Hub', image }: { open: boolean; onEnter: () => void; title?: string; image?: HomeImage }) {
  const customUrl = useImageUrl(image?.kind === 'custom' ? image.imageId : null);
  const img =
    image?.kind === 'custom' && customUrl ? { src: customUrl, width: image.width, height: image.height, split: image.split, tipY: 0.5 } : DEFAULT_IMAGE;
  const { src: SRC, width: IMG_W, height: IMG_H, split: SPLIT, tipY: TIP_Y } = img;
  const [ref, size] = useElementSize<HTMLDivElement>();
  const reduced = useReducedMotion();
  // Once fully open, hide the layer entirely (and stop drawing its canvases).
  const [gone, setGone] = useState(false);
  const [spark, setSpark] = useState(0);
  const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

  useEffect(() => {
    if (!open) {
      setGone(false);
      ref.current?.focus({ preventScroll: true });
    }
  }, [open, ref]);

  useEffect(() => {
    if (open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        enter();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const enter = () => {
    if (open) return;
    setSpark((s) => s + 1);
    onEnter();
  };

  // Geometry: the image spans the full width (a little wider, so the arms run off
  // both edges) and the fingertip gap sits exactly on the centre line.
  const W = size.width;
  const H = size.height;
  const imgW = Math.max(W / (2 * Math.min(SPLIT, 1 - SPLIT)), H * 1.05);
  const imgH = imgW * (IMG_H / IMG_W);
  const top = H * 0.56 - imgH / 2;
  const leftW = SPLIT * imgW;
  const rightW = (1 - SPLIT) * imgW;
  const ready = W > 0 && H > 0;

  const doorTransition = reduced ? { duration: 0.01 } : { duration: open ? 1.7 : 1.4, ease: doorEase, delay: open ? 0.35 : 0 };

  return (
    <div
      ref={ref}
      className="fixed inset-0 z-50 overflow-hidden outline-none"
      style={{ visibility: gone ? 'hidden' : 'visible', pointerEvents: open ? 'none' : 'auto', cursor: 'pointer' }}
      onClick={enter}
      role="button"
      aria-label="Enter the trading hub"
      tabIndex={open ? -1 : 0}
    >
      {ready && (
        <>
          {/* Left door: Adam's arm */}
          <motion.div
            className="absolute inset-y-0 left-0 bg-ink"
            style={{ width: Math.ceil(W / 2) + 1 }}
            initial={false}
            animate={{ x: open ? '-100%' : '0%' }}
            transition={doorTransition}
            onAnimationComplete={() => open && setGone(true)}
          >
            <div className="absolute" style={{ top, left: W / 2 - leftW, width: leftW, height: imgH }}>
              <DitherFigure
                src={SRC}
                crop={[0, 0, SPLIT, 1]}
                fallback="none"
                cell={W < 700 ? 2.5 : 3}
                fit="contain"
                edgeFade={0}
                contrast={1.1}
                assembleDuration={1.6}
                delay={0.15}
                pushRadius={80}
                paused={open || gone}
                ariaLabel="Adam’s arm, dithered"
              />
            </div>
          </motion.div>

          {/* Right door: God's arm */}
          <motion.div
            className="absolute inset-y-0 bg-ink"
            style={{ left: Math.floor(W / 2), width: W - Math.floor(W / 2) }}
            initial={false}
            animate={{ x: open ? '100%' : '0%' }}
            transition={doorTransition}
          >
            <div className="absolute" style={{ top, left: 0, width: rightW, height: imgH }}>
              <DitherFigure
                src={SRC}
                crop={[SPLIT, 0, 1 - SPLIT, 1]}
                fallback="none"
                cell={W < 700 ? 2.5 : 3}
                fit="contain"
                edgeFade={0}
                contrast={1.1}
                assembleDuration={1.6}
                delay={0.15}
                pushRadius={80}
                paused={open || gone}
                ariaLabel="The hand of God, dithered"
              />
            </div>
          </motion.div>

          {/* The spark where the fingertips almost touch */}
          {spark > 0 && !reduced && (
            <motion.div
              key={spark}
              className="pointer-events-none absolute rounded-full"
              style={{
                left: W / 2 - 90,
                top: top + imgH * TIP_Y - 90,
                width: 180,
                height: 180,
                background: 'radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.25) 18%, rgba(255,255,255,0.05) 45%, rgba(255,255,255,0) 70%)',
              }}
              initial={{ opacity: 0, scale: 0.3 }}
              animate={{ opacity: [0, 0.9, 0], scale: [0.3, 1, 1.6] }}
              transition={{ duration: 0.9, ease: calm }}
            />
          )}

          {/* "Trading Hub" — faint, above the arms */}
          <motion.h1
            className="pointer-events-none absolute inset-x-0 text-center font-serif font-light italic leading-none text-fg"
            style={{ top: Math.max(H * 0.12, top + imgH * 0.12 - 40), fontSize: 'clamp(40px, 5.2vw, 88px)', letterSpacing: '0.01em' }}
            initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
            animate={open ? { opacity: 0, y: -8, filter: 'blur(4px)' } : { opacity: 0.34, y: 0, filter: 'blur(0px)' }}
            transition={open ? { duration: 0.45, ease: calm } : { duration: 1.6, ease: calm, delay: 0.9 }}
          >
            {title}
          </motion.h1>

          {/* A whisper of a hint */}
          <motion.p
            className="label pointer-events-none absolute inset-x-0 bottom-10 text-center text-[#3A3A3A]"
            initial={{ opacity: 0 }}
            animate={{ opacity: open ? 0 : 1 }}
            transition={open ? { duration: 0.3 } : { duration: 1.2, delay: 2.4 }}
          >
            {touch ? 'Tap to enter' : 'Click to enter'}
          </motion.p>
        </>
      )}
    </div>
  );
}
