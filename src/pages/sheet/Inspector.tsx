import { headOf } from '../../domain/derive';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SheetParts } from './sheetParts';
import s from './TabletSheet.module.css';

interface CardProps {
  title: string;
  /** Beside the title, bold: the note or the key. */
  value?: string;
  /** After the value, muted, or in the warning colour with `warn`. */
  note?: string;
  warn?: boolean;
  open: boolean;
  onToggle(open: boolean): void;
  children: ReactNode;
}

/**
 * One section of the inspector: a white card whose heading line folds and unfolds it, with what it holds at a glance.
 * Every section looks and folds the same way.
 */
function Card({ title, value, note, warn = false, open, onToggle, children }: CardProps) {
  return (
    <details className={s.card} open={open} onToggle={e => onToggle(e.currentTarget.open)}>
      <summary className={s.cardHead}>
        <span className={s.cardTitle}>{title}</span>
        {value && <span className={s.cardValue}>{value}</span>}
        {note && <span className={warn ? s.cardWarn : s.cardNote}>{note}</span>}
      </summary>
      <div className={s.cardBody}>{children}</div>
    </details>
  );
}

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
      <Card title="Fingering" value={noteName} open={noteOpen} onToggle={setNoteOpen}>
        {panel || (
          <div className={s.empty}>
            <strong className={s.emptyTitle}>No note selected</strong>
            <span className={s.emptyText}>Tap a note to see its fingering here.</span>
          </div>
        )}
      </Card>
      {mode !== 'view' && <Card title="Lyrics & chords" open={textOpen} onToggle={setTextOpen}>{cards.text}</Card>}
      <Card title="Key" value={writtenKey} note={fitText(counts)} warn={counts.bad > 0} open={keyOpen} onToggle={setKeyOpen}>
        {cards.key}
        {cards.range}
      </Card>
    </aside>
  );
}
