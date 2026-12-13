import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { optionsFor, type FingeringOption } from '../domain/fingerings';
import { FAMILIES, familyMembers, inst, isTransposing, noteNameFlat, type Instrument } from '../domain/instruments';
import type { InstId } from '../domain/types';
import { FingeringChart } from '../render/FingeringChart';
import { modelFor } from '../render/keymap/models';
import { useApp } from '../state/store';
import { FingeringView, fingeringNote } from '../ui/fingering/FingeringView';
import { Segmented } from '../ui/Segmented';
import { isApple } from '../ui/shortcuts';
import { isTouchLayout, useFormFactor } from '../shell/formFactor';
import { lazyModule, lazyView } from '../shell/lazy';
import { spell, type Spelled } from '../domain/keys';
import { readNote } from '../domain/noteText';
import { defaultNote, inRange, readAddress, writeAddress, type FingeringsState } from './fingerings/address';
import { Accidentals } from './fingerings/Accidentals';
import { RangeStrip } from './fingerings/RangeStrip';
import { StaffPicker } from './fingerings/StaffPicker';
import DesktopFingerings from './fingerings/DesktopFingerings';
import { BY, SHAPES, summaryOf, SYSTEMS, type FingeringsParts } from './fingerings/fingeringsParts';
import { readSoprano, writeSoprano } from './fingerings/prefs';
import { pitchOf } from './fingerings/staff';
import sr from '../styles/srOnly.module.css';
import s from './Fingerings.module.css';

/** "Standard" for the first option, "Alternate n" for the others. */
const optionLabel = (index: number) => (index === 0 ? 'Standard' : `Alternate ${index}`);

/** The note of that letter nearest the current one, as A–G do on the sheet; null when none is in range. */
function nearestOf(letter: string, near: number, lo: number, hi: number): number | null {
  const read = readNote(letter, near, lo, hi);
  return 'pitch' in read ? read.pitch : null;
}

/** The phone and tablet layout is a chunk of its own (design 6): the desktop never loads it. */
export const touchFingeringsModule = lazyModule(() => import('./fingerings/TouchFingerings').then(m => m.default));
const TouchFingerings = lazyView(touchFingeringsModule);

/** The note's fingerings, each a mini chart with its name and tip; the chosen one pressed. */
function AlternateList({ kind, options, alt, onPick }: {
  kind: Instrument['kind']; options: FingeringOption[]; alt: number; onPick(index: number): void;
}) {
  return (
    <ul className={s.alts}>
      {options.map((o, k) => (
        <li key={`${k}-${o.n}`}>
          <button type="button" className={s.alt} aria-pressed={k === alt} onClick={() => onPick(k)}>
            <svg className={s.mini} viewBox="-22 -4 44 98" aria-hidden="true">
              <FingeringChart kind={kind} option={o} style="full" x={0} y={0} />
            </svg>
            <span className={s.altText}>
              <span className={s.altName}>{optionLabel(k)}</span>
              {fingeringNote(o.n) && <span className={s.altTip}>{fingeringNote(o.n)}</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Where the page's keys do nothing: typing, and controls that use the arrow keys themselves. */
const OWN_KEYS = 'input, textarea, select, [contenteditable="true"], [role="radiogroup"]';

/** The Fingerings page (design 4.2): any note on any instrument, on its chart and on the instrument. */
export default function Fingerings() {
  const [params, setParams] = useSearchParams();
  const preferred = useApp(a => a.instId);
  const formFactor = useFormFactor();
  const st = useMemo(() => readAddress(params, preferred, readSoprano()), [params, preferred]);
  const i = inst(st.inst);
  const options = optionsFor(st.inst, st.note, st.system);
  const alt = st.alt < options.length ? st.alt : 0;
  const option = options[alt] ?? null;
  const mod = isApple() ? '⌘' : 'Ctrl';
  const range = useMemo(() => Array.from({ length: i.ext - i.lo + 1 }, (_, k) => i.lo + k), [i.lo, i.ext]);
  // "It sounds" names every note as it sounds: the strip, the staff and the heading move by the transposition.
  const bySound = st.by === 'sound';
  const shift = bySound ? -i.off : 0;

  const show = (patch: Partial<FingeringsState>) => {
    const next = { ...st, alt, ...patch };
    if (patch.shape) writeSoprano(patch.shape);
    setParams(writeAddress(next), { replace: true });
  };
  // The shown note as ♭ ♮ ♯ spelled it (B♯4, not C5) until the note changes another way; otherwise its flat name.
  const [chosenSpelling, setChosenSpelling] = useState<Spelled | null>(null);
  const shownNote = st.note + shift;
  const spelled = chosenSpelling && pitchOf(chosenSpelling) === shownNote ? chosenSpelling : spell(shownNote, -1);
  const pickNote = (note: number) => {
    if (!inRange(st.inst, note)) return;
    setChosenSpelling(null);
    show({ note, alt: 0 });
  };
  const pickShown = (pitch: number) => pickNote(pitch - shift);
  const pickSpelled = (next: Spelled) => {
    pickShown(pitchOf(next));
    setChosenSpelling(next);
  };
  const pickInst = (id: InstId) => show({ inst: id, note: inRange(id, st.note) ? st.note : defaultNote(id), alt: 0 });

  // The page's keys (design 4.6): ↑ ↓ semitone, Ctrl/⌘ ↑ ↓ octave, A–G note name; not while typing or in a control
  // that moves with the arrow keys (a radio group, the chart's keys, which mark the press as handled).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey) return;
      if (e.target instanceof Element && e.target.closest(OWN_KEYS)) return;
      const octave = e.ctrlKey || e.metaKey;
      let next: number | null = null;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') next = st.note + (e.key === 'ArrowUp' ? 1 : -1) * (octave ? 12 : 1);
      else if (!octave && !e.shiftKey && /^[a-g]$/i.test(e.key)) {
        const shown = nearestOf(e.key, st.note + shift, i.lo + shift, i.ext + shift);
        next = shown === null ? null : shown - shift;
      }
      if (next === null) return;
      e.preventDefault();
      setChosenSpelling(null);
      if (inRange(st.inst, next)) setParams(writeAddress({ ...st, note: next, alt: 0 }), { replace: true });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [st, setParams, i.lo, i.ext, shift]);

  const parts: FingeringsParts = {
    views: modelFor(st.inst, i.kind, st.shape).views.map(v => ({ id: v.id, label: v.label })),
    noteHeading: bySound ? 'Note as it sounds' : 'Note as you read it',
    instrument: (labelHidden, selectClass) => (
      <>
        <label htmlFor="fingerings-inst" className={labelHidden ? sr.srOnly : s.forLabel}>for <span className={s.srOnly}>instrument</span></label>
        <select id="fingerings-inst" className={selectClass ?? s.select} value={st.inst} onChange={e => pickInst(e.target.value as InstId)}>
          {FAMILIES.map(f => (
            <optgroup key={f} label={f}>
              {familyMembers(f).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </optgroup>
          ))}
        </select>
      </>
    ),
    instrumentName: i.name,
    settings: (i.kind === 'rec' || st.inst === 'ssax') && (
      <>
        {i.kind === 'rec' && (
          <Segmented label="Recorder system" size="small" value={st.system} options={SYSTEMS} onChange={system => show({ system, alt: 0 })} />
        )}
        {st.inst === 'ssax' && (
          <Segmented label="Soprano saxophone shape" size="small" value={st.shape} options={SHAPES} onChange={shape => show({ shape })} />
        )}
      </>
    ),
    nameBy: isTransposing(i) && (
      <Segmented label="Name notes as" size="small" value={st.by ?? 'read'} options={BY} onChange={by => show({ by })} />
    ),
    summary: summaryOf({ by: st.by ?? 'read', system: st.system, shape: st.shape }, st.inst, i.kind, isTransposing(i)),
    range: {
      notes: range,
      current: st.note,
      pick: pickNote,
      name: n => noteNameFlat(n + shift),
      multi: n => optionsFor(st.inst, n, st.system).length > 1,
      extended: n => n > i.hi,
    },
    noteRow: (
      <RangeStrip notes={range} current={st.note} onPick={pickNote} shift={shift}
        hasAlternates={n => optionsFor(st.inst, n, st.system).length > 1} extended={n => n > i.hi} />
    ),
    staffPicker: (
      <>
        <StaffPicker pitch={shownNote} spelled={spelled} lo={i.lo + shift} hi={i.ext + shift} onPick={pickShown} />
        <Accidentals spelled={spelled} lo={i.lo + shift} hi={i.ext + shift} mod={mod} onPick={pickSpelled} />
      </>
    ),
    alternates: options.length > 0 ? <AlternateList kind={i.kind} options={options} alt={alt} onPick={k => show({ alt: k })} /> : null,
    alternateCount: options.length,
    view: opts => (
      <FingeringView inst={st.inst} written={st.note} name={spelled.name} bySound={bySound} option={option}
        optionLabel={optionLabel(alt)} soprano={st.shape} {...opts} />
    ),
  };

  // The page's only branch on the form factor.
  if (isTouchLayout(formFactor)) return <TouchFingerings parts={parts} phone={formFactor === 'phone'} />;
  return <DesktopFingerings parts={parts} />;
}
