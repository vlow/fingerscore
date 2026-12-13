import { headOf } from '../../domain/derive';
import { useEffect, useRef, useState } from 'react';
import FoldCard from '../../ui/touch/FoldCard';
import type { SheetParts } from './sheetParts';
import s from './TabletSheet.module.css';

/** The key line's verdict on the range: notes out of range, hard notes, or that every note fits. */
export function fitText(counts: { bad: number; ext: number }): string {
  if (counts.bad > 0) return counts.bad === 1 ? '1 note out of range' : `${counts.bad} notes out of range`;
  if (counts.ext > 0) return counts.ext === 1 ? '1 hard note' : `${counts.ext} hard notes`;
  return 'every note fits';
}

/**
 * The tablet's inspector, 300 px on the right in both orientations (design 6.2, 6.3, 6.5, after the iPad boards): cards
 * that fold the same way. Fingering, open: the selected note's fingering (Keys by finger folded inside it). Key, folded:
 * the key and its fit check on its line, the stepper, the keys that fit and the range inside. In Edit mode also Lyrics &
 * chords. The instrument and Show on sheet, set once a sheet, are in the ⋯ menu. Selecting a note fills the Fingering
 * card and opens it.
 */
export default function Inspector({ parts }: { parts: SheetParts }) {
  const { cards, selectedId, mode, derived } = parts;
  const fingering = useRef(parts.fingering);
  fingering.current = parts.fingering;
  const events = useRef(derived.events);
  events.current = derived.events;
  const [noteOpen, setNoteOpen] = useState(true);
  const [keyOpen, setKeyOpen] = useState(false);
  const [textOpen, setTextOpen] = useState(true);

  // A note selected in View, by a tap or by the arrow keys, shows its fingering here and opens its card. Closing the
  // fingering (Esc) keeps it closed until another note is selected. A tied continuation shows its tied note's fingering.
  useEffect(() => {
    if (selectedId === null || mode !== 'view') return;
    setNoteOpen(true);
    if (!fingering.current.open) fingering.current.show(headOf(events.current, selectedId));
  }, [selectedId, mode]);

  const panel = parts.fingeringPanel('inspector');
  const shown = panel ? derived.events.find(e => e.id === parts.fingering.noteId) : undefined;
  let noteName: string | undefined;
  if (shown) noteName = shown.rest ? 'Rest' : shown.spelled.name;
  const { counts, writtenKey } = derived;

  return (
    <aside aria-label="Inspector" data-print-hide="" className={s.inspector}>
      <FoldCard title="Fingering" value={noteName} open={noteOpen} onToggle={setNoteOpen}>
        {panel || (
          <div className={s.empty}>
            <strong className={s.emptyTitle}>No note selected</strong>
            <span className={s.emptyText}>Tap a note to see its fingering here.</span>
          </div>
        )}
      </FoldCard>
      {mode !== 'view' && <FoldCard title="Lyrics & chords" open={textOpen} onToggle={setTextOpen}>{cards.text}</FoldCard>}
      <FoldCard title="Key" value={writtenKey} note={fitText(counts)} warn={counts.bad > 0} open={keyOpen} onToggle={setKeyOpen}>
        {cards.key}
        {cards.range}
      </FoldCard>
    </aside>
  );
}
