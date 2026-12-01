import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Trade } from '../db/types';
import { useSettings } from '../db/settings';
import { useEscape } from '../lib/hooks';
import { POSTER_H, POSTER_W, renderPoster, roman, type PosterResult } from './poster';

const ease = [0.22, 1, 0.36, 1] as const;

const addMonths = (ym: string, k: number) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + k, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const monthLabel = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-GB', { month: 'long', year: 'numeric' });
};
const newSeed = () => (Math.random() * 2 ** 31) | 0;

/** Monthly poster: preview, pick a month, re-roll the artwork, download / copy / share. */
export function PosterDialog({ open, onClose, trades }: { open: boolean; onClose: () => void; trades: Trade[] }) {
  return <AnimatePresence>{open && <Inner onClose={onClose} trades={trades} />}</AnimatePresence>;
}

function defaultMonth(trades: Trade[]) {
  const now = new Date();
  const cur = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  if (trades.some((t) => t.date.startsWith(cur))) return cur;
  const last = trades.reduce((a, t) => (t.date > a ? t.date : a), '');
  return last ? last.slice(0, 7) : cur;
}

function Inner({ onClose, trades }: { onClose: () => void; trades: Trade[] }) {
  const settings = useSettings();
  const [month, setMonth] = useState(() => defaultMonth(trades));
  const [seed, setSeed] = useState(newSeed);
  const [info, setInfo] = useState<PosterResult | null>(null);
  const [busy, setBusy] = useState(true);
  const [msg, setMsg] = useState('');
  const view = useRef<HTMLCanvasElement>(null);
  const job = useRef(0);
  useEscape(onClose);

  const canCopy = typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    try {
      const f = new File([new Blob()], 'x.png', { type: 'image/png' });
      setCanShare(!!navigator.canShare?.({ files: [f] }));
    } catch {
      setCanShare(false);
    }
  }, []);

  // Render off-screen, then swap into view, so the preview never shows a half-drawn poster.
  useEffect(() => {
    const id = ++job.current;
    setBusy(true);
    const off = document.createElement('canvas');
    renderPoster(off, { appName: settings.appName, accent: settings.accent, month, trades }, seed)
      .then((res) => {
        if (id !== job.current || !view.current) return;
        const v = view.current;
        v.width = off.width;
        v.height = off.height;
        v.getContext('2d')!.drawImage(off, 0, 0);
        setInfo(res);
      })
      .catch((e) => console.error('Poster failed', e))
      .finally(() => id === job.current && setBusy(false));
  }, [month, seed, trades, settings.appName, settings.accent]);

  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(''), 2600);
  };
  const fileName = `${(settings.appName || 'lucius').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${month}.png`;
  const blob = useCallback(
    () =>
      new Promise<Blob | null>((res) => {
        const c = view.current;
        if (!c) return res(null);
        c.toBlob(res, 'image/png');
      }),
    [],
  );

  const download = async () => {
    const b = await blob();
    if (!b) return;
    const url = URL.createObjectURL(b);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    flash('Poster saved.');
  };
  const copy = async () => {
    try {
      const b = await blob();
      if (!b) return;
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]);
      flash('Copied — paste it anywhere.');
    } catch {
      flash('Copy isn’t available here — use Download.');
    }
  };
  const share = async () => {
    const b = await blob();
    if (!b) return;
    try {
      await navigator.share({ files: [new File([b], fileName, { type: 'image/png' })], title: monthLabel(month) });
    } catch {
      /* cancelled */
    }
  };

  const changeMonth = (k: number) => {
    setMonth((m) => addMonths(m, k));
    setSeed(newSeed()); // a new poster gets new artwork
  };

  return (
    <motion.div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px] md:p-8"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Monthly poster"
    >
      <motion.div
        className="grid max-h-full w-full max-w-[1080px] grid-cols-1 gap-6 overflow-y-auto rounded-[8px] bg-[#0D0D0D] p-5 ring-1 ring-inset ring-[#222] md:grid-cols-[minmax(0,1fr)_280px] md:p-7"
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.6, ease }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Preview */}
        <div className="relative mx-auto w-full" style={{ maxWidth: `calc(min(76vh, 900px) * ${POSTER_W / POSTER_H})` }}>
          <div className="relative w-full overflow-hidden rounded-[4px] bg-ink ring-1 ring-[#1C1C1C]" style={{ aspectRatio: `${POSTER_W} / ${POSTER_H}` }}>
            <canvas ref={view} className={`h-full w-full transition-opacity duration-500 ${busy ? 'opacity-40' : 'opacity-100'}`} aria-label={`Poster for ${monthLabel(month)}`} />
            <AnimatePresence>
              {busy && (
                <motion.span className="label absolute inset-x-0 bottom-4 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  Composing…
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-col">
          <div className="flex items-start justify-between">
            <div>
              <p className="label mb-2">Monthly poster</p>
              <h2 className="font-serif text-[34px] font-light italic leading-none text-fg">{monthLabel(month).split(' ')[0]}.</h2>
            </div>
            <button className="btn-ghost -mr-2 text-[12px]" onClick={onClose}>
              Close
            </button>
          </div>

          <div className="mt-6 flex items-center gap-2">
            <button onClick={() => changeMonth(-1)} aria-label="Previous month" className="flex h-8 w-8 items-center justify-center rounded-full text-[13px] text-muted ring-1 ring-inset ring-[#2A2A2A] transition-colors duration-500 hover:text-fg">
              ←
            </button>
            <span className="num min-w-[130px] text-center text-[13px] text-fg">{monthLabel(month)}</span>
            <button onClick={() => changeMonth(1)} aria-label="Next month" className="flex h-8 w-8 items-center justify-center rounded-full text-[13px] text-muted ring-1 ring-inset ring-[#2A2A2A] transition-colors duration-500 hover:text-fg">
              →
            </button>
          </div>

          <div className="mt-6 border-t border-hair pt-5">
            <p className="label text-[9.5px]">Plate</p>
            <p className="mt-1.5 font-serif text-[20px] italic text-fg">{info ? `Pl. ${roman(info.plate)} — ${info.motif}` : '—'}</p>
            <p className="mt-1 text-[11.5px] text-faint">{info ? `${info.style === 'ascii' ? 'Glyph' : 'Dot'} dither · “${info.motto}”` : ''}</p>
            <button onClick={() => setSeed(newSeed())} disabled={busy} className="btn-ghost mt-3 -ml-2.5 ring-1 ring-inset ring-[#2A2A2A]">
              ↻ New artwork
            </button>
            <p className="mt-2 text-[11px] leading-relaxed text-faint">Every poster gets freshly generated artwork — busts, columns, temples, arches, globes. Re-roll until you like it.</p>
          </div>

          <div className="mt-auto space-y-2 pt-8">
            <button onClick={download} disabled={busy} className="btn-solid h-10 w-full text-[13px]">
              Download PNG
            </button>
            <div className="flex gap-2">
              {canCopy && (
                <button onClick={copy} disabled={busy} className="btn-ghost h-9 flex-1 ring-1 ring-inset ring-[#2A2A2A]">
                  Copy image
                </button>
              )}
              {canShare && (
                <button onClick={share} disabled={busy} className="btn-ghost h-9 flex-1 ring-1 ring-inset ring-[#2A2A2A]">
                  Share…
                </button>
              )}
            </div>
            <p className="h-4 text-center text-[11.5px] text-muted">{msg}</p>
            <p className="text-center text-[10.5px] text-faint">2160 × 2700 · made on this device</p>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
