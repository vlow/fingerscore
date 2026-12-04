import { headOf } from '../../domain/derive';
import { useEffect, useRef, type ReactNode } from 'react';
import type { SheetParts } from './sheetParts';
import m from './sheetMenus.module.css';
import s from './TabletSheet.module.css';

interface Props {
  parts: SheetParts;
  /** 'side': 300 px on the right (landscape). 'bottom': three columns under the paper (portrait). */
  placement: 'side' | 'bottom';
}

function Section({ id, title, children }: { id: string; title: ReactNode; children: ReactNode }) {
  return (
    <section className={m.section} aria-labelledby={id}>
      <h2 id={id} className={m.sectionTitle}>{title}</h2>
      <div className={m.card}>{children}</div>
    </section>
  );
}

/**
 * The tablet's inspector (design 6.2, 6.3, 6.5, after the iPad boards): the selected note's fingering, the key with its
 * fit check, the instrument and Show on sheet; in Edit mode also Lyrics & chords. Selecting a note fills it.
 */
export default function Inspector({ parts, placement }: Props) {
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
  const key = (
    <Section id="inspector-key" title="Key & transposition">
      {cards.key}
      {cards.range}
    </Section>
  );
  const instrument = (
    <section className={`${m.section} ${m.field}`}>
      <label htmlFor="inst" className={m.sectionTitle}>Fingerings for</label>
      <div className={m.card}>{cards.instrument}</div>
    </section>
  );
  const show = <Section id="inspector-show" title="Show on sheet">{cards.show}</Section>;

  return (
    <aside aria-label="Inspector" data-placement={placement} data-print-hide="" className={placement === 'side' ? s.inspectorSide : s.inspectorBottom}>
      {placement === 'side' ? (
        <>{note}{instrument}{key}{show}</>
      ) : (
        <>
          <div className={s.part} data-column="note">{note}</div>
          <div className={s.part} data-column="key">{key}</div>
          <div className={s.part} data-column="show">{instrument}{show}</div>
        </>
      )}
    </aside>
  );
}
