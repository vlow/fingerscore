import type { Alter, Spelled } from '../../domain/keys';
import s from '../Fingerings.module.css';
import { pitchOf, withAlter, withOctave } from './staff';

interface Props { spelled: Spelled; lo: number; hi: number; mod: string; onPick(spelled: Spelled): void }

/**
 * The row under the staff (design 4.2): ♭ ♮ ♯ put that accidental before the note, as on paper, and − + move it an
 * octave. The note keeps its letter, so ♯ on B gives B♯, not C. A button whose note lies outside lo..hi is disabled.
 */
export function Accidentals(p: Props) {
  const fits = (next: Spelled) => pitchOf(next) >= p.lo && pitchOf(next) <= p.hi;
  const accidental = (label: string, title: string, alter: Alter) => {
    const next = withAlter(p.spelled, alter);
    return (
      <button type="button" className={s.segButton} aria-label={title} title={title} aria-pressed={p.spelled.alter === alter}
        disabled={!fits(next)} onClick={() => p.onPick(next)}>
        {label}
      </button>
    );
  };
  const octave = (label: string, name: string, by: 1 | -1, keys: string) => {
    const next = withOctave(p.spelled, p.spelled.octave + by);
    return (
      <button type="button" className={s.segButton} aria-label={name} title={`${name} (${p.mod}+${by > 0 ? '↑' : '↓'})`}
        aria-keyshortcuts={keys} disabled={!fits(next)} onClick={() => p.onPick(next)}>
        {label}
      </button>
    );
  };
  return (
    <div className={s.noteRow}>
      <div className={s.segmented} role="group" aria-label="Accidental">
        {accidental('♭', 'Flat', -1)}
        {accidental('♮', 'Natural', 0)}
        {accidental('♯', 'Sharp', 1)}
      </div>
      <div className={s.segmented} role="group" aria-label="Octave">
        {octave('−', 'Octave down', -1, 'Control+ArrowDown Meta+ArrowDown')}
        <span className={s.octaveLabel}>Octave {p.spelled.octave}</span>
        {octave('+', 'Octave up', 1, 'Control+ArrowUp Meta+ArrowUp')}
      </div>
    </div>
  );
}
