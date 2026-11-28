import { noteNameFlat } from '../../domain/instruments';
import s from '../Fingerings.module.css';

const NATURAL: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/**
 * ♭ ♮ ♯ under the staff (design 4.2): they alter the letter of the chosen note, as an accidental does on the staff.
 * A button whose note lies outside lo..hi is disabled.
 */
export function Accidentals(p: { pitch: number; lo: number; hi: number; onPick(pitch: number): void }) {
  const name = noteNameFlat(p.pitch);
  const natural = (Math.floor(p.pitch / 12)) * 12 + NATURAL[name[0]];
  const flat = name.includes('♭');
  const button = (label: string, title: string, target: number, pressed: boolean) => (
    <button type="button" className={s.pickButton} aria-label={title} title={title} aria-pressed={pressed}
      disabled={target < p.lo || target > p.hi} onClick={() => p.onPick(target)}>
      {label}
    </button>
  );
  return (
    <div className={s.accidentals} role="group" aria-label="Accidental">
      {button('♭', 'Flat', natural - 1, flat)}
      {button('♮', 'Natural', natural, !flat)}
      {button('♯', 'Sharp', natural + 1, false)}
    </div>
  );
}
