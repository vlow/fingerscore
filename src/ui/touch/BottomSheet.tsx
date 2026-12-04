import { useEffect, useId, useRef, type ReactNode } from 'react';
import s from './BottomSheet.module.css';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface Props { title: string; open: boolean; onClose(): void; children: ReactNode }

/**
 * A sheet that slides up from the bottom over a scrim (the phone board's Key, Note and More sheets): a grabber, the
 * title and Done. It is modal: Tab stays inside, Esc, Done and a tap on the scrim close it, and the focus goes back to
 * the control that had it when the sheet opened.
 */
export default function BottomSheet({ title, open, onClose, children }: Props) {
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    box.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close.current();
      } else if (e.key === 'Tab') {
        keepTabInside(e, box.current);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open]);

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

/** Tab past the last control goes to the first, Shift+Tab before the first to the last. */
function keepTabInside(e: KeyboardEvent, box: HTMLElement | null) {
  if (!box) return;
  const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)];
  if (items.length === 0) { e.preventDefault(); return; }
  const first = items[0];
  const last = items[items.length - 1];
  const at = document.activeElement;
  const inside = at instanceof Node && box.contains(at) && at !== box;
  let to: HTMLElement | null = null;
  if (!inside) to = e.shiftKey ? last : first;
  else if (e.shiftKey && at === first) to = last;
  else if (!e.shiftKey && at === last) to = first;
  if (!to) return;
  e.preventDefault();
  to.focus();
}
