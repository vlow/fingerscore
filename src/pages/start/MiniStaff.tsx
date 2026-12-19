import s from './MiniStaff.module.css';

/** Staff lines, bottom (E4) last. */
const LINES = [8, 15, 22, 29, 36];
const BOTTOM = 36;
const STEP = 3.5;
const DOT_TOP = 50;

// The hero's picture (the desktop hero, the landing page's Play mode sheet): a phrase with its charts, top hole first.
// Drawn with the fourth note in the accent colour.
export const HERO_STEPS = [2, 4, 4, 5, 6, 5, 4, 7];
export const HERO_CHARTS = [[1, 1, 1], [1, 1, 0], [1, 1, 0], [1, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 0], [0, 0, 0]].map(c => c.map(Boolean));

/** A sketch of a chart under the note: fewer holes closed as the note rises. Decoration, not a real fingering. */
const sketch = (step: number) => [step < 5, step < 3, step < 1];

/**
 * A few notes on a treble staff, each with a three-hole chart under it: the start page's picture of a sheet.
 * Steps count from the bottom line (0 = E4); -2 is middle C on a ledger line.
 */
export default function MiniStaff({ steps, gap = 28, charts, accent }: {
  steps: number[];
  /** Distance between notes. */
  gap?: number;
  /** Closed holes per note, top first; a sketch from the pitch when left out. */
  charts?: boolean[][];
  /** The note drawn in the accent colour. */
  accent?: number;
}) {
  const width = 28 + (steps.length - 1) * gap;
  return (
    <svg className={s.staff} viewBox={`0 0 ${width} 70`} width="100%" height="70" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
      {LINES.map(y => <line key={y} className={s.line} x1="0" x2={width} y1={y} y2={y} />)}
      {steps.map((step, i) => {
        const x = 14 + i * gap;
        const y = BOTTOM - step * STEP;
        const up = step < 4;
        return (
          <g key={x} className={i === accent ? s.accent : undefined}>
            {step <= -2 && <line className={s.line} x1={x - 8} x2={x + 8} y1={BOTTOM + 7} y2={BOTTOM + 7} />}
            <ellipse cx={x} cy={y} rx="4.6" ry="3.4" transform={`rotate(-20 ${x} ${y})`} className={s.head} />
            <line className={s.stem} x1={up ? x + 4.2 : x - 4.2} x2={up ? x + 4.2 : x - 4.2} y1={y} y2={up ? y - 20 : y + 20} />
            {(charts?.[i] ?? sketch(step)).map((closed, k) => {
              const cy = DOT_TOP + k * 7;
              return <circle key={cy} cx={x} cy={cy} r="2.6" className={closed ? s.closed : s.open} />;
            })}
          </g>
        );
      })}
    </svg>
  );
}
