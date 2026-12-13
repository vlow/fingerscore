import type { Derived } from '../../domain/derive';
import { keyName, mod12 } from '../../domain/keys';
import type { Doc } from '../../domain/types';
import { useApp } from '../../state/store';
import type { SheetParts } from './sheetParts';
import s from './sheetMenus.module.css';

interface KeyChip { shift: number; pc: number; name: string }

/** One chip per written key whose best shift has no unplayable note, best ranked first. */
export function keyChips(doc: Doc, derived: Derived): KeyChip[] {
  const chips: KeyChip[] = [];
  for (const r of derived.ranked) {
    if (r.bad > 0) continue;
    const pc = mod12(doc.originalTonicPc + r.shift + derived.inst.off);
    if (!chips.some(c => c.pc === pc)) chips.push({ shift: r.shift, pc, name: keyName(pc, doc.originalMode) });
  }
  return chips;
}

/**
 * The Key sheet (design 6.1): the instrument, the key with its stepper and the "sounds" line, the fit check, a chip
 * for each key that fits, and Show on sheet. It reuses the desktop cards' contents; the chips are new.
 */
export default function KeySheet({ parts }: { parts: SheetParts }) {
  const { doc, derived, cards } = parts;
  const setShift = useApp(st => st.setShift);
  return (
    <>
      <section className={`${s.section} ${s.field}`}>
        <label htmlFor="inst" className={s.sectionTitle}>Fingerings for</label>
        <div className={s.card}>{cards.instrument}</div>
      </section>
      <section className={s.section} aria-labelledby="key-sheet-key">
        <h3 id="key-sheet-key" className={s.sectionTitle}>Key &amp; transposition</h3>
        <div className={s.card}>{cards.key}</div>
      </section>
      <section className={s.section} aria-labelledby="key-sheet-fit">
        <h3 id="key-sheet-fit" className={s.sectionTitle}>Range check</h3>
        <div className={s.card}>{cards.range}</div>
      </section>
      <div role="group" aria-label="Keys that fit your instrument" className={s.chips}>
        {keyChips(doc, derived).map(c => {
          const on = c.pc === derived.writtenTonicPc;
          return (
            <button key={c.pc} type="button" className={s.chip} aria-pressed={on} onClick={() => { if (!on) setShift(c.shift); }}>
              {c.name}
            </button>
          );
        })}
      </div>
      <section className={s.section} aria-labelledby="key-sheet-show">
        <h3 id="key-sheet-show" className={s.sectionTitle}>Show on sheet</h3>
        <div className={s.card}>{cards.show}</div>
      </section>
    </>
  );
}
