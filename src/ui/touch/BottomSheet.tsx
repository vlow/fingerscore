import { useId, useRef, type ReactNode } from 'react';
import { useModal } from './useModal';
import s from './BottomSheet.module.css';

interface Props { title: string; open: boolean; onClose(): void; children: ReactNode }

/**
 * A sheet that slides up from the bottom over a scrim (the phone board's Key, Note and More sheets): a grabber, the
 * title and Done. It is modal: Tab stays inside, Esc, Done and a tap on the scrim close it, and the focus goes back to
 * the control that had it when the sheet opened.
 */
export default function BottomSheet({ title, open, onClose, children }: Props) {
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  useModal(open, box, onClose);

  if (!open) return null;
  return (
    <div className={s.layer} data-print-hide="">
      <button type="button" className={s.scrim} data-scrim="" tabIndex={-1} aria-label={`Close ${title}`} onClick={onClose} />
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={s.sheet}>
        <span className={s.grabber} data-grabber="" aria-hidden="true" />
        <div className={s.head}>
          <h2 id={titleId} className={s.title}>{title}</h2>
          <button type="button" className={s.done} onClick={onClose}>Done</button>
        </div>
        <div className={s.body}>{children}</div>
      </div>
    </div>
  );
}
