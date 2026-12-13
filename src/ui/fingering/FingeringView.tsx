import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { FingeringOption } from '../../domain/fingerings';
import { displayName, inst, isTransposing, noteNameFlat, rangeState, type RangeState } from '../../domain/instruments';
import type { InstId } from '../../domain/types';
import { FingeringChart, MissingChart } from '../../render/FingeringChart';
import { ChartTargets } from '../../render/keymap/ChartTargets';
import { InstrumentDrawing } from '../../render/keymap/InstrumentDrawing';
import type { KeyEvents } from '../../render/keymap/KeyTarget';
import { modelFor, type SopranoShape } from '../../render/keymap/models';
import s from './FingeringView.module.css';
import { KeysByFinger } from './KeysByFinger';

const SCALE = 4;
const IDLE = 'Point at a key';

export interface FingeringViewProps {
  inst: InstId;
  /** The written pitch. */
  written: number;
  /** Its name as the score spells it (D♯5 in E major); without one, the flat name the app uses elsewhere. */
  name?: string;
  /** The fingering shown; null when the note has no sourced fingering. */
  option: FingeringOption | null;
  /** What the option is among the note's options: "Standard", "Alternate 2". */
  optionLabel: string;
  soprano: SopranoShape;
  /** The panel shows one view of the instrument at a time; the page all of them. */
  onlyView?: string;
  /** The page shows the sounding note first ("It sounds"), and the written one after it. */
  bySound?: boolean;
  /** The page's left column: above the chart the note picker, below it the note's fingerings. */
  aboveChart?: ReactNode;
  belowChart?: ReactNode;
  /** The note's lyric on the sheet, shown with its name (the phone's Note sheet). */
  lyric?: string;
  /** Keys by finger starts folded behind its heading (the tablet's inspector, where room is short). */
  foldKeys?: boolean;
  /**
   * The touch Fingerings page: what comes just before Keys by finger, in one block with it. The block goes under the
   * chart and the drawing, or beside them in a 300 px column with `keysBeside` (the tablet).
   */
  beforeKeys?: ReactNode;
  keysBeside?: boolean;
}

/** Each key the option presses, with how far: 1 closed, 0.5 half (a half-hole, or a recorder's larger double hole). */
function pressedKeys(option: FingeringOption | null): Map<string, number> {
  if (option === null) return new Map();
  return new Map<string, number>([
    ...option.h.flatMap((v, i): [string, number][] => (v > 0 ? [[`h${i}`, v]] : [])),
    ...option.x.map((x): [string, number] => [x, 1]),
  ]);
}

/**
 * What a fingering's name adds to its label: the data names most standard fingerings "standard", sometimes with a
 * player's note after it ("standard · ease the lip pressure"); the label says "Standard" already.
 */
export function fingeringNote(name: string): string {
  return name.replace(/^standard(?: · )?/, '');
}

/** The words after a key's name in the info line. */
function pressWord(value: number): string {
  if (value === 1) return ' · pressed';
  return value > 0 ? ' · half pressed' : '';
}

/** The placeholder a note without a fingering gets, as on a sheet: out of range, extended, or altissimo. */
function missingType(range: RangeState): 'bad' | 'ext' | 'alt' {
  if (range === 'ok') return 'alt';
  return range;
}

/**
 * One fingering, three views that point at each other (design 4.1): the chart, the instrument from its fixed sides, and
 * the keys to press. Pointing at a key anywhere highlights it everywhere and names it; a click pins it, Esc unpins.
 */
export function FingeringView(p: FingeringViewProps) {
  const i = inst(p.inst);
  const model = modelFor(p.inst, i.kind, p.soprano);
  const pressed = useMemo(() => pressedKeys(p.option), [p.option]);
  const names = useMemo(() => Object.fromEntries(model.keys.map(k => [k.id, `${k.name} (${k.finger})`])), [model]);
  const [active, setActive] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const shown = active ?? pinned;
  // A second click on the pinned key unpins it and lets go of its highlight, though the pointer is still on it.
  const events: KeyEvents = {
    onActive: setActive,
    onPick: id => {
      if (pinned === id) setActive(null);
      setPinned(pinned === id ? null : id);
    },
  };

  const key = shown === null ? undefined : model.keys.find(k => k.id === shown);
  const info = key ? `${key.name} · ${key.finger}${pressWord(pressed.get(key.id) ?? 0)}` : IDLE;

  // Esc unpins. Only while a key is pinned, so Esc keeps its other meanings (closing a panel) the rest of the time.
  useEffect(() => {
    if (pinned === null) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setPinned(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [pinned]);

  const name = p.name ?? noteNameFlat(p.written);
  const note = fingeringNote(p.option?.n ?? '');
  const pressedCount = model.keys.filter(k => pressed.has(k.id)).length;
  const page = p.aboveChart !== undefined || p.belowChart !== undefined;
  const sounding = noteNameFlat(p.written - i.off);
  let role: string | null = null;
  if (p.bySound) role = `sounds · you read ${noteNameFlat(p.written)}`;
  else if (isTransposing(i)) role = `written · sounds ${sounding}`;
  const chart = (
    <figure className={s.chart}>
      <svg viewBox="-90 -12 180 380" role="group" aria-label="Fingering chart">
        {p.option ? (
          <>
            <FingeringChart kind={i.kind} option={p.option} style="full" x={0} y={0} scale={SCALE} />
            <g transform={`scale(${SCALE})`}>
              <ChartTargets kind={i.kind} names={names} shown={shown} events={events} />
            </g>
          </>
        ) : (
          <g transform={`scale(${SCALE})`}>
            <MissingChart type={missingType(rangeState(i, p.written))} x={0} y={0} />
          </g>
        )}
      </svg>
      {!page && <figcaption className={s.caption}>Chart</figcaption>}
    </figure>
  );

  const keysHint = p.option && pressedCount > 0 ? `${pressedCount} pressed · point at a key to find it` : 'all keys open';
  const none = p.option === null && <p className={s.none} role="note">No sourced fingering for this note. fingerscore never guesses.</p>;
  const keyList = <KeysByFinger keys={model.keys} pressed={pressed} shown={shown} pinned={pinned} setActive={setActive} onPick={events.onPick} />;

  const keys = p.foldKeys ? (
    <details className={s.keys}>
      <summary className={s.keysSummary}>
        <span className={s.eyebrow}>Keys by finger</span>
        <span className={s.muted}>{p.option && pressedCount > 0 ? `${pressedCount} pressed` : 'all keys open'}</span>
      </summary>
      {none}
      {keyList}
    </details>
  ) : (
    <div className={s.keys}>
      <div className={s.eyebrowRow}>
        <h3 className={s.eyebrow}>Keys by finger</h3>
        <span className={s.muted}>{keysHint}</span>
      </div>
      {none}
      {keyList}
    </div>
  );
  // The touch page's block with Keys by finger: under the chart and the drawing, or beside them.
  let around = '';
  if (p.beforeKeys !== undefined) around = ` ${p.keysBeside ? s.beside : s.below}`;

  return (
    <section className={`${s.view} ${p.onlyView ? s.narrow : ''} ${page ? s.page : ''}${around}`} aria-label={`Fingering for ${name}`}>
      <header className={s.head}>
        <p className={s.note}>{name}</p>
        <div className={s.about}>
          {p.lyric && <p className={s.lyric}>{p.lyric}</p>}
          {role && <p className={s.role}>{role}</p>}
          <p className={s.sub}>{displayName(i)}{p.option ? ` · ${p.optionLabel}` : ''}{note ? ` · ${note}` : ''}</p>
        </div>
        <output className={s.info} data-shown={key ? '' : undefined} aria-live="polite" title={info}>{info}</output>
      </header>

      <div className={s.choose}>
        {p.aboveChart}
        {page && (
          <div className={s.eyebrowRow}>
            <h2 className={s.eyebrow}>Chart</h2>
            {p.option && <span className={s.muted}>{p.optionLabel}</span>}
          </div>
        )}
        {chart}
        {p.belowChart}
      </div>

      <figure className={s.drawing}>
        <InstrumentDrawing model={model} pressed={pressed} shown={shown} events={events} only={p.onlyView} />
      </figure>

      {p.beforeKeys === undefined ? keys : <div className={s.beforeKeys}>{p.beforeKeys}{keys}</div>}
    </section>
  );
}
