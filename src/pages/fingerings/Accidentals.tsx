import type { Alter, Spelled } from '../../domain/keys';
import s from '../Fingerings.module.css';
import { pitchOf, withAlter } from './staff';

/**
 * ♭ ♮ ♯ under the staff (design 4.2): they put that accidental before the note, as on paper. The note keeps its line
 * or space; only the accidental changes, so ♯ on B gives B♯, not C. A button whose note lies outside lo..hi is disabled.
 */
export function Accidentals(p: { spelled: Spelled; lo: number; hi: number; onPick(spelled: Spelled): void }) {
  const button = (label: string, title: string, alter: Alter) => {
    const next = withAlter(p.spelled, alter);
    const pitch = pitchOf(next);
    return (
      <button type="button" className={s.pickButton} aria-label={title} title={title} aria-pressed={p.spelled.alter === alter}
        disabled={pitch < p.lo || pitch > p.hi} onClick={() => p.onPick(next)}>
        {label}
      </button>
    );
  };
  return (
    <div className={s.accidentals} role="group" aria-label="Accidental">
      {button('♭', 'Flat', -1)}
      {button('♮', 'Natural', 0)}
      {button('♯', 'Sharp', 1)}
    </div>
  );
}
