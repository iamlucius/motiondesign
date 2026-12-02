import { Fragment, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { LESSONS, type Lesson } from '../lessons/lessons';
import { LessonFigure } from './Diagrams';
import { FundingPlanner, PairsTable, RiskCalculator, StacksTable } from './Tools';
import { setStudied, toggleCheck, useProgress } from '../lib/progress';
import type { LessonId } from '../lessons/ids';

const ease = [0.22, 1, 0.36, 1] as const;

/** Text with *highlighted* spans. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*[^*]+\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('*') && p.endsWith('*') ? (
          <span key={i} className="text-fg">
            {p.slice(1, -1)}
          </span>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

function SectionHead({ label, right }: { label: string; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-y border-hair px-3 py-3">
      <span className="label">{label}</span>
      {right && <span className="label text-faint">{right}</span>}
    </div>
  );
}

export default function LessonView({ lesson, onNavigate }: { lesson: Lesson; onNavigate: (id: LessonId) => void }) {
  const progress = useProgress();
  const index = LESSONS.findIndex((l) => l.id === lesson.id);
  const prev = LESSONS[index - 1];
  const next = LESSONS[index + 1];
  const studied = !!progress.studied[lesson.id];
  const checked = lesson.steps.filter((_, i) => progress.checks[`${lesson.id}:${i}`]).length;
  const [replay, setReplay] = useState(0);

  return (
    <div className="px-[var(--g)] pb-24">
      {/* Hero */}
      <div className="flex flex-wrap items-end justify-between gap-6 px-3 pb-10 pt-12 md:pt-16">
        <div className="max-w-[880px]">
          <p className="label mb-3">
            Lesson {lesson.numeral} · {lesson.minutes} min read{lesson.bonus ? ' · Bonus' : ''}
          </p>
          <h2 className={`font-extralight leading-[0.95] tracking-tightest text-fg ${lesson.bonus ? 'shimmer-text' : ''}`} style={{ fontSize: 'clamp(40px, 5.5vw, 88px)' }}>
            {lesson.headline}
          </h2>
          <p className="mt-6 max-w-[680px] text-[17px] font-light leading-[1.6] text-muted">{lesson.summary}</p>
        </div>
        <div className="text-right">
          <p className="label mb-2">Lesson</p>
          <p className="num font-extralight leading-none tracking-tightest text-accent" style={{ fontSize: 'clamp(40px, 5vw, 80px)' }}>
            {index + 1}
            <span className="ml-2 text-[14px] tracking-normal text-muted">of {LESSONS.length}</span>
          </p>
        </div>
      </div>

      {/* The idea + figure */}
      <div className="grid grid-cols-1 border-t border-hair lg:grid-cols-2">
        <section className="px-3 py-10 lg:border-r lg:border-hair lg:pr-10">
          <p className="label mb-6">The idea</p>
          <div className="space-y-5">
            {lesson.idea.map((p, i) => (
              <p key={i} className="max-w-[620px] text-[15.5px] leading-[1.75] text-muted">
                <Rich text={p} />
              </p>
            ))}
          </div>
        </section>
        <section className="px-3 py-10 lg:pl-10">
          <p className="label mb-6">Figure {lesson.numeral}</p>
          <div className="rounded-[6px] bg-[#0E0E0E] px-4 py-6 md:px-6">
            <LessonFigure key={replay} id={lesson.id} />
            <div className="mt-5 flex items-end justify-between gap-4">
              <p className="max-w-[440px] text-[12px] leading-[1.55] text-faint">{lesson.figure}</p>
              <button onClick={() => setReplay((r) => r + 1)} className="btn-ghost shrink-0 text-[11.5px]">
                Replay
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Key ideas */}
      <SectionHead label="Key ideas" right={`${lesson.keyIdeas.length} ideas`} />
      <ol>
        {lesson.keyIdeas.map((k, i) => (
          <motion.li
            key={k.title}
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.7, ease, delay: i * 0.05 }}
            className="grid grid-cols-[48px_1fr] gap-x-4 border-b border-[#151515] px-3 py-7 md:grid-cols-[72px_minmax(0,1fr)_minmax(0,1.05fr)] md:items-baseline"
          >
            <span className="num pt-1 text-[13px] text-faint md:pt-0">{ROMAN[i]}.</span>
            <p className="text-[clamp(22px,2.4vw,34px)] font-extralight leading-[1.15] tracking-tight text-fg">{k.title}</p>
            <p className="col-start-2 mt-3 max-w-[560px] text-[14px] leading-[1.7] text-muted md:col-start-auto md:mt-0">{k.body}</p>
          </motion.li>
        ))}
      </ol>

      {/* Tool */}
      {lesson.extra && (
        <div className="px-3 py-12">
          {lesson.extra === 'calculator' && <RiskCalculator />}
          {lesson.extra === 'planner' && <FundingPlanner />}
          {lesson.extra === 'pairs' && <PairsTable />}
          {lesson.extra === 'stacks' && <StacksTable />}
        </div>
      )}

      {/* Checklist + mistakes */}
      <div className={`grid grid-cols-1 border-t border-hair lg:grid-cols-2 ${lesson.extra ? '' : 'mt-12'}`}>
        <section className="px-3 py-10 lg:border-r lg:border-hair lg:pr-10">
          <div className="mb-6 flex items-center justify-between">
            <p className="label">How to use it</p>
            <p className="label num text-faint">
              {checked} / {lesson.steps.length}
            </p>
          </div>
          <ul className="space-y-1">
            {lesson.steps.map((s, i) => {
              const on = !!progress.checks[`${lesson.id}:${i}`];
              return (
                <li key={i}>
                  <button
                    onClick={() => toggleCheck(lesson.id, i)}
                    aria-pressed={on}
                    className="group -mx-2 flex w-[calc(100%+16px)] items-start gap-4 rounded-[4px] px-2 py-3 text-left transition-colors duration-300 hover:bg-[#121212]"
                  >
                    <span
                      className={`mt-[3px] flex h-[14px] w-[14px] shrink-0 items-center justify-center rounded-[2.5px] ring-1 ring-inset transition-all duration-500 ${on ? 'bg-fg ring-fg shadow-[0_0_10px_rgba(255,255,255,0.35)]' : 'ring-[#3A3A3A] group-hover:ring-[#5A5A5A]'}`}
                    >
                      {on && (
                        <svg viewBox="0 0 10 10" className="h-[9px] w-[9px] text-ink">
                          <path d="M2 5.2 4.1 7.2 8 2.8" fill="none" stroke="currentColor" strokeWidth="1.5" />
                        </svg>
                      )}
                    </span>
                    <span className={`text-[14.5px] leading-[1.6] transition-colors duration-500 ${on ? 'text-muted line-through decoration-[#3A3A3A]' : 'text-fg'}`}>{s}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
        <section className="border-t border-hair px-3 py-10 lg:border-t-0 lg:pl-10">
          <p className="label mb-6">Common mistakes</p>
          <ul className="space-y-4">
            {lesson.mistakes.map((m) => (
              <li key={m} className="flex items-start gap-4">
                <span className="mt-[9px] h-px w-4 shrink-0 bg-[#3A3A3A]" />
                <span className="text-[14.5px] leading-[1.6] text-muted">{m}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Terms */}
      <SectionHead label="Terms" />
      <dl className="grid grid-cols-2 gap-x-6 gap-y-8 px-3 py-10 md:grid-cols-4">
        {lesson.terms.map((t) => (
          <div key={t.term}>
            <dt className="num text-[clamp(20px,2vw,28px)] font-extralight tracking-tight text-fg">{t.term}</dt>
            <dd className="mt-2 text-[12.5px] leading-[1.55] text-muted">{t.def}</dd>
          </div>
        ))}
      </dl>

      {/* Studied */}
      <div className="flex flex-wrap items-center justify-between gap-6 border-y border-hair px-3 py-8">
        <div>
          <p className="text-[clamp(22px,2.4vw,32px)] font-extralight tracking-tight text-fg">{studied ? 'Studied.' : 'Finished the lesson?'}</p>
          <p className="mt-1 text-[12.5px] text-faint">
            {studied ? `Marked on ${new Date(progress.studied[lesson.id]!).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'Mark it studied to track your progress on the hub.'}
          </p>
        </div>
        <button
          onClick={() => setStudied(lesson.id, !studied)}
          aria-pressed={studied}
          className={`rounded-[4px] px-4 py-2 text-[13px] ring-1 ring-inset transition-all duration-500 ${studied ? 'bg-fg text-ink ring-fg shadow-[0_0_14px_rgba(255,255,255,0.25)]' : 'text-muted ring-[#2A2A2A] hover:text-fg hover:ring-[#4A4A4A]'}`}
        >
          {studied ? 'Studied ✓' : 'Mark as studied'}
        </button>
      </div>

      {/* Previous / next */}
      <nav className="grid grid-cols-2" aria-label="Lessons">
        <div className="border-r border-hair px-3 py-10">
          {prev && (
            <button onClick={() => onNavigate(prev.id)} className="group text-left">
              <span className="label block transition-colors duration-500 group-hover:text-fg">← Lesson {prev.numeral}</span>
              <span className="mt-3 block text-[clamp(20px,2.6vw,40px)] font-extralight leading-[1.1] tracking-tight text-muted transition-colors duration-500 group-hover:text-fg">
                {prev.title}
              </span>
            </button>
          )}
        </div>
        <div className="px-3 py-10 text-right">
          {next && (
            <button onClick={() => onNavigate(next.id)} className="group text-right">
              <span className="label block transition-colors duration-500 group-hover:text-fg">Lesson {next.numeral} →</span>
              <span
                className={`mt-3 block text-[clamp(20px,2.6vw,40px)] font-extralight leading-[1.1] tracking-tight transition-colors duration-500 group-hover:text-fg ${next.bonus ? 'shimmer-text' : 'text-muted'}`}
              >
                {next.title}
              </span>
            </button>
          )}
        </div>
      </nav>

      <p className="border-t border-hair px-3 pt-8 text-[11.5px] leading-[1.6] text-faint">
        Educational only. Nothing here is financial advice or a recommendation to trade. Trading leveraged products carries a high risk of losing money.
      </p>
    </div>
  );
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
