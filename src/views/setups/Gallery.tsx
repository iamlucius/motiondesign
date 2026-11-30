import { useRef, useState, type DragEvent } from 'react';
import { db } from '../../db/db';
import type { SetupDoc } from '../../db/types';
import { storeImage, useImageUrl } from '../../lib/hooks';
import { Lightbox } from '../../components/Lightbox';
import { ditherImageToCanvas } from '../../fx/dither';

/** Drag-and-drop screenshot gallery, stored locally, with a dither-on-hover toggle. */
export function Gallery({ doc }: { doc: SetupDoc }) {
  const [over, setOver] = useState(false);
  const [dither, setDither] = useState(true);
  const [open, setOpen] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const add = async (files: FileList | File[]) => {
    const imgs = [...files].filter((f) => f.type.startsWith('image/'));
    if (!imgs.length) return;
    const ids: number[] = [];
    for (const f of imgs) ids.push(await storeImage(f, `setup:${doc.id}`));
    const cur = await db.setups.get(doc.id);
    await db.setups.update(doc.id, { imageIds: [...(cur?.imageIds ?? []), ...ids], updatedAt: Date.now() });
  };

  const remove = async (id: number) => {
    const cur = await db.setups.get(doc.id);
    await db.setups.update(doc.id, { imageIds: (cur?.imageIds ?? []).filter((x) => x !== id), updatedAt: Date.now() });
    await db.images.delete(id);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (e.dataTransfer.files?.length) add(e.dataTransfer.files);
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <span className="label">Example charts</span>
        <button className="text-[11px] text-faint transition-colors hover:text-fg" onClick={() => setDither((d) => !d)}>
          Dither on hover: <span className="text-muted">{dither ? 'On' : 'Off'}</span>
        </button>
      </div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={`rounded-[6px] p-2 ring-1 ring-inset transition-colors duration-500 ${over ? 'bg-[#151515] ring-[#4A4A4A]' : 'ring-[#1F1F1F]'}`}
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {doc.imageIds.map((id, i) => (
            <Thumb key={id} id={id} dither={dither} onOpen={() => setOpen(i)} />
          ))}
          <button
            onClick={() => fileRef.current?.click()}
            className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-[4px] border border-dashed border-[#2A2A2A] text-[11.5px] text-faint transition-colors duration-500 hover:border-[#4A4A4A] hover:text-muted"
          >
            <span className="text-[18px] font-extralight">+</span>
            Drop or browse
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) add(e.target.files);
            e.target.value = '';
          }}
        />
      </div>
      <Lightbox ids={doc.imageIds} index={open} onClose={() => setOpen(null)} onDelete={remove} caption={doc.id === 'IRL_ERL' ? 'IRL → ERL' : 'ERL → IRL'} />
    </div>
  );
}

function Thumb({ id, dither, onOpen }: { id: number; dither: boolean; onOpen: () => void }) {
  const url = useImageUrl(id);
  const canvas = useRef<HTMLCanvasElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const [hover, setHover] = useState(false);

  const onEnter = () => {
    setHover(true);
    if (dither && canvas.current && img.current?.complete) ditherImageToCanvas(img.current, canvas.current, 2.5);
  };

  return (
    <button onClick={onOpen} onMouseEnter={onEnter} onMouseLeave={() => setHover(false)} className="group relative aspect-[4/3] overflow-hidden rounded-[4px] bg-[#111]">
      {url && <img ref={img} src={url} alt="" className="h-full w-full object-cover opacity-80 grayscale transition duration-700 group-hover:opacity-100" />}
      <canvas
        ref={canvas}
        className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-500 ${dither && hover ? 'opacity-100' : 'opacity-0'}`}
        aria-hidden
      />
    </button>
  );
}
