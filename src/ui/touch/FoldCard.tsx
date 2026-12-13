import type { ReactNode } from 'react';
import s from './FoldCard.module.css';

interface Props {
  title: string;
  /** Beside the title, bold: the note, the key or the settings at a glance. */
  value?: string;
  /** After the value, muted, or in the warning colour with `warn`. */
  note?: string;
  warn?: boolean;
  open: boolean;
  onToggle(open: boolean): void;
  children: ReactNode;
}

/**
 * A white card whose heading line folds and unfolds it, with what it holds at a glance: the tablet inspector's
 * sections and the touch Scales page's settings. Every such card looks and folds the same way.
 */
export default function FoldCard({ title, value, note, warn = false, open, onToggle, children }: Props) {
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
