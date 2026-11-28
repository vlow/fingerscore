import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { optionsFor, type RecorderSystem } from '../domain/fingerings';
import { FAMILIES, familyMembers, inst } from '../domain/instruments';
import type { InstId } from '../domain/types';
import { FingeringChart } from '../render/FingeringChart';
import type { SopranoShape } from '../render/keymap/models';
import { useApp } from '../state/store';
import { FingeringView, fingeringNote } from '../ui/fingering/FingeringView';
import { Segmented } from '../ui/Segmented';
import { spell, type Spelled } from '../domain/keys';
import { readNote } from '../domain/noteText';
import { defaultNote, inRange, readAddress, writeAddress, type FingeringsState } from './fingerings/address';
import { Accidentals } from './fingerings/Accidentals';
import { RangeStrip } from './fingerings/RangeStrip';
import { StaffPicker } from './fingerings/StaffPicker';
import { readSoprano, writeSoprano } from './fingerings/prefs';
import { pitchOf } from './fingerings/staff';
import s from './Fingerings.module.css';

const SYSTEMS: { value: RecorderSystem; content: string }[] = [{ value: 'baroque', content: 'Baroque' }, { value: 'german', content: 'German fingering' }];
const SHAPES: { value: SopranoShape; content: string }[] = [{ value: 'straight', content: 'Straight' }, { value: 'curved', content: 'Curved' }];

/** "Standard" for the first option, "Alternate n" for the others. */
const optionLabel = (index: number) => (index === 0 ? 'Standard' : `Alternate ${index}`);
/** The same on a small tile: "Standard", "Alt. n". */
const shortLabel = (index: number) => (index === 0 ? 'Standard' : `Alt. ${index}`);

/** The note of that letter nearest the current one, as A–G do on the sheet; null when none is in range. */
function nearestOf(letter: string, near: number, lo: number, hi: number): number | null {
  const read = readNote(letter, near, lo, hi);
  return 'pitch' in read ? read.pitch : null;
}

/** Where the page's keys do nothing: typing, and controls that use the arrow keys themselves. */
const OWN_KEYS = 'input, textarea, select, [contenteditable="true"], [role="radiogroup"]';

/** The Fingerings page (design 4.2): any note on any instrument, on its chart and on the instrument. */
export default function Fingerings() {
  const [params, setParams] = useSearchParams();
  const preferred = useApp(a => a.instId);
  const st = useMemo(() => readAddress(params, preferred, readSoprano()), [params, preferred]);
  const i = inst(st.inst);
  const options = optionsFor(st.inst, st.note, st.system);
  const alt = st.alt < options.length ? st.alt : 0;
  const option = options[alt] ?? null;
  const range = useMemo(() => Array.from({ length: i.ext - i.lo + 1 }, (_, k) => i.lo + k), [i.lo, i.ext]);

  const show = (patch: Partial<FingeringsState>) => {
    const next = { ...st, alt, ...patch };
    if (patch.shape) writeSoprano(patch.shape);
    setParams(writeAddress(next), { replace: true });
  };
  // The note as ♭ ♮ ♯ spelled it (B♯4, not C5) until the note changes another way; otherwise its flat name.
  const [chosenSpelling, setChosenSpelling] = useState<Spelled | null>(null);
  const spelled = chosenSpelling && pitchOf(chosenSpelling) === st.note ? chosenSpelling : spell(st.note, -1);
  const pickNote = (note: number) => {
    if (!inRange(st.inst, note)) return;
    setChosenSpelling(null);
    show({ note, alt: 0 });
  };
  const pickSpelled = (next: Spelled) => {
    pickNote(pitchOf(next));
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
      else if (!octave && !e.shiftKey && /^[a-g]$/i.test(e.key)) next = nearestOf(e.key, st.note, i.lo, i.ext);
      if (next === null) return;
      e.preventDefault();
      setChosenSpelling(null);
      if (inRange(st.inst, next)) setParams(writeAddress({ ...st, note: next, alt: 0 }), { replace: true });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [st, setParams, i.lo, i.ext]);

  return (
    <div className={s.page}>
      <div className={s.head}>
        <h1 className={s.h1}>Fingerings</h1>
        <div className={s.bar}>
          <label htmlFor="fingerings-inst" className={s.forLabel}>for <span className={s.srOnly}>instrument</span></label>
          <select id="fingerings-inst" className={s.select} value={st.inst} onChange={e => pickInst(e.target.value as InstId)}>
            {FAMILIES.map(f => (
              <optgroup key={f} label={f}>
                {familyMembers(f).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </optgroup>
            ))}
          </select>
          {i.kind === 'rec' && (
            <Segmented label="Recorder system" size="small" value={st.system} options={SYSTEMS} onChange={system => show({ system, alt: 0 })} />
          )}
          {st.inst === 'ssax' && (
            <Segmented label="Soprano saxophone shape" size="small" value={st.shape} options={SHAPES} onChange={shape => show({ shape })} />
          )}
        </div>
      </div>

      <RangeStrip notes={range} current={st.note} onPick={pickNote}
        hasAlternates={n => optionsFor(st.inst, n, st.system).length > 1} extended={n => n > i.hi} />

      {/* The chart's column holds the staff above the chart and the note's fingerings below it. */}
      <FingeringView inst={st.inst} written={st.note} name={spelled.name} option={option} optionLabel={optionLabel(alt)} soprano={st.shape}
        aboveChart={(
          <div className={s.pickStaff} role="group" aria-label="Choose a note">
            <StaffPicker pitch={st.note} spelled={spelled} lo={i.lo} hi={i.ext} onPick={pickNote} />
            <Accidentals spelled={spelled} lo={i.lo} hi={i.ext} onPick={pickSpelled} />
          </div>
        )}
        belowChart={options.length > 1 && (
          <div className={s.pickAlts}>
            <h2 className={s.cardTitle}>Fingerings <span className={s.count}>{options.length}</span></h2>
            <ul className={s.alts}>
              {options.map((o, k) => (
                <li key={`${k}-${o.n}`}>
                  <button type="button" className={s.alt} aria-pressed={k === alt} title={fingeringNote(o.n) || undefined}
                    onClick={() => show({ alt: k })}>
                    <svg className={s.mini} viewBox="-22 -4 44 98" aria-hidden="true">
                      <FingeringChart kind={i.kind} option={o} style="full" x={0} y={0} />
                    </svg>
                    <span className={s.altName}>{shortLabel(k)}</span>
                    {fingeringNote(o.n) && <span className={s.srOnly}>, {fingeringNote(o.n)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )} />
    </div>
  );
}
