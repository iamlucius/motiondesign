import { useState } from 'react';
import { DitherFigure } from '../fx/DitherFigure';
import { FxCanvas } from '../fx/FxCanvas';
import type { PresetName } from '../fx/presets';
import { setMotionPref, isReducedMotion } from '../fx/engine';
import { useReducedMotion } from '../lib/hooks';

/** /lab — a test bench for the dither component and the particle presets. */
export function Lab() {
  const [mode, setMode] = useState<'dots' | 'ascii'>('dots');
  const [cell, setCell] = useState(4);
  const [key, setKey] = useState(0);
  const reduced = useReducedMotion();
  const presets: { name: PresetName; title: string }[] = [
    { name: 'steppedLine', title: 'steppedLine' },
    { name: 'orbitIRLERL', title: 'orbitIRLERL' },
    { name: 'dotSphere', title: 'dotSphere' },
    { name: 'ditherBust', title: 'ditherBust' },
  ];
  const asciiCell = Math.max(7, cell * 2);

  return (
    <main className="min-h-screen bg-ink text-fg">
      <header className="flex h-14 items-center justify-between border-b border-hair px-8">
        <div className="flex items-center gap-6">
          <span className="label">Lucius · Lab</span>
          <a href="/" className="link-quiet text-[12px]">
            ← App
          </a>
        </div>
        <div className="flex items-center gap-2 text-[12px]">
          <button className="btn-ghost" onClick={() => setMode(mode === 'dots' ? 'ascii' : 'dots')}>
            Mode: {mode}
          </button>
          <button className="btn-ghost" onClick={() => setCell(cell === 3 ? 4 : cell === 4 ? 5 : 3)}>
            Cell: {mode === 'ascii' ? asciiCell : cell}px
          </button>
          <button className="btn-ghost" onClick={() => setKey((k) => k + 1)}>
            Re-assemble
          </button>
          <button className="btn-ghost" onClick={() => setMotionPref(isReducedMotion() ? 'full' : 'reduce')}>
            Motion: {reduced ? 'reduced' : 'full'}
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 border-b border-hair md:grid-cols-4">
        {[
          { label: 'Column · /figures/column-1', src: '/figures/column-1', fallback: 'column' as const, column: { shaft: 520 } },
          { label: 'Column (short)', src: '/figures/column-3', fallback: 'column' as const, column: { shaft: 320 } },
          { label: 'Bust · /figures/bust', src: '/figures/bust', fallback: 'bust' as const },
          { label: 'Statue · /figures/statue', src: '/figures/statue', fallback: 'bust' as const, bustAngle: -0.5 },
        ].map((f, i) => (
          <div key={`${i}-${key}`} className="relative h-[560px] border-hair md:border-r">
            <span className="label absolute left-5 top-4 z-10">{f.label}</span>
            <div className="absolute inset-0 px-6 pb-6 pt-12">
              <DitherFigure
                src={f.src}
                fallback={f.fallback}
                column={f.column}
                bustAngle={f.bustAngle}
                mode={mode}
                cell={mode === 'ascii' ? asciiCell : cell}
                align="bottom"
              />
            </div>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-px bg-hair md:grid-cols-4">
        {presets.map((p) => (
          <div key={p.name} className="bg-ink p-4">
            <div className="group relative h-[300px] rounded-card bg-card transition-colors duration-700 hover:bg-card-hover">
              <span className="absolute left-4 top-3.5 text-[15px] font-medium">{p.title}</span>
              <div className="absolute inset-x-[15%] inset-y-[20%]">
                <FxCanvas preset={p.name} />
              </div>
              <span className="absolute bottom-3.5 left-4 text-[12px] text-muted">src/fx/presets/{p.name}.ts</span>
            </div>
          </div>
        ))}
      </section>
      <p className="px-8 py-6 text-[12px] text-muted">
        Drop images into <code className="font-mono text-fg">public/figures/</code> (column-1/2/3, bust, statue — .png, .webp, .jpg). Cut-out PNGs on transparent
        backgrounds give the cleanest dither.
      </p>
    </main>
  );
}
