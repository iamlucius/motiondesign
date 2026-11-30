import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useEscape, useImageUrl } from '../lib/hooks';

/** Fullscreen image viewer. ←/→ to navigate, Esc to close. */
export function Lightbox({
  ids,
  index,
  onClose,
  onDelete,
  caption,
}: {
  ids: number[];
  index: number | null;
  onClose: () => void;
  onDelete?: (id: number) => void;
  caption?: string;
}) {
  return <AnimatePresence>{index !== null && ids.length > 0 && <Inner ids={ids} start={index} onClose={onClose} onDelete={onDelete} caption={caption} />}</AnimatePresence>;
}

function Inner({ ids, start, onClose, onDelete, caption }: { ids: number[]; start: number; onClose: () => void; onDelete?: (id: number) => void; caption?: string }) {
  const [i, setI] = useState(Math.min(start, ids.length - 1));
  const id = ids[Math.min(i, ids.length - 1)];
  const url = useImageUrl(id);
  useEscape(onClose);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setI((v) => (v + 1) % ids.length);
      if (e.key === 'ArrowLeft') setI((v) => (v - 1 + ids.length) % ids.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ids.length]);

  useEffect(() => {
    if (i >= ids.length) setI(Math.max(0, ids.length - 1));
  }, [ids.length, i]);

  return (
    <motion.div
      className="fixed inset-0 z-[60] flex flex-col bg-[#050505]/95 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-hair px-6" onClick={(e) => e.stopPropagation()}>
        <span className="label">
          {caption ? `${caption} · ` : ''}
          {i + 1} / {ids.length}
        </span>
        <div className="flex items-center gap-1">
          {ids.length > 1 && (
            <>
              <button className="btn-ghost" onClick={() => setI((v) => (v - 1 + ids.length) % ids.length)}>
                ←
              </button>
              <button className="btn-ghost" onClick={() => setI((v) => (v + 1) % ids.length)}>
                →
              </button>
            </>
          )}
          {onDelete && (
            <button
              className="btn-ghost"
              onClick={() => {
                if (confirm('Delete this image?')) onDelete(id);
              }}
            >
              Delete
            </button>
          )}
          <button className="btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-6 md:p-12">
        <AnimatePresence mode="wait">
          {url && (
            <motion.img
              key={url}
              src={url}
              alt=""
              className="max-h-full max-w-full rounded-[4px] object-contain"
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45 }}
              onClick={(e) => e.stopPropagation()}
            />
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
