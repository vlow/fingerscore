import { headOf } from '../../domain/derive';
import { useEffect, useRef, type ReactNode } from 'react';
import type { SheetParts } from './sheetParts';
import m from './sheetMenus.module.css';
import s from './TabletSheet.module.css';

function Section({ id, title, children }: { id: string; title: ReactNode; children: ReactNode }) {
  return (
    <section className={m.section} aria-labelledby={id}>
      <h2 id={id} className={m.sectionTitle}>{title}</h2>
      <div className={m.card}>{children}</div>
    </section>
  );
}

/** The key line's verdict on the range: notes out of range, hard notes, or that every note fits. */
export function fitText(counts: { bad: number; ext: number }): string {
  if (counts.bad > 0) return counts.bad === 1 ? '1 note out of range' : `${counts.bad} notes out of range`;
  if (counts.ext > 0) return counts.ext === 1 ? '1 hard note' : `${counts.ext} hard notes`;
  return 'every note fits';
}

/**
 * The tablet's inspector, 300 px on the right in both orientations (design 6.2, 6.3, 6.5, after the iPad boards): the
 * selected note's fingering (Keys by finger folded) and the key, folded to one line with its fit check; in Edit mode
 * also Lyrics & chords. The instrument and Show on sheet, set once a sheet, are in the ⋯ menu. Selecting a note fills it.
 */
export default function Inspector({ parts }: { parts: SheetParts }) {
  const { cards, selectedId, mode } = parts;
  const fingering = useRef(parts.fingering);
  fingering.current = parts.fingering;
  const events = useRef(parts.derived.events);
  events.current = parts.derived.events;

  // A note selected in View, by a tap or by the arrow keys, shows its fingering here. Closing the fingering (Esc) keeps
  // it closed until another note is selected. A tied continuation shows its tied note's fingering.
  useEffect(() => {
    if (selectedId !== null && mode === 'view' && !fingering.current.open) fingering.current.show(headOf(events.current, selectedId));
  }, [selectedId, mode]);

  const note = (
    <>
      {parts.fingeringPanel('inspector') || (
        <div className={`${m.card} ${s.empty}`}>
          <strong className={s.emptyTitle}>No note selected</strong>
          <span className={s.emptyText}>Tap a note to see its fingering here.</span>
        </div>
      )}
      {mode !== 'view' && <Section id="inspector-text" title="Lyrics & chords">{cards.text}</Section>}
    </>
  );
  // The key folds to one line: the key you read and whether the notes fit; the transposition and the range open from it.
  const { counts, writtenKey } = parts.derived;
  const key = (
    <details className={`${m.card} ${s.fold}`}>
      <summary className={s.foldSummary}>
        <span className={s.foldTitle}>Key</span>
        <span className={s.foldValue}>{writtenKey}</span>
        <span className={counts.bad > 0 ? s.foldWarn : s.foldNote}>{fitText(counts)}</span>
      </summary>
      {cards.key}
      {cards.range}
    </details>
  );

  return (
    <aside aria-label="Inspector" data-print-hide="" className={s.inspector}>
      {note}{key}
    </aside>
  );
}
