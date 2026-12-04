import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A modal box while `open` (the phone's bottom sheets, the tablet's popover): the box takes the focus, Tab stays inside,
 * Esc closes it, and the focus goes back to the control that had it when the box opened.
 */
export function useModal(open: boolean, box: RefObject<HTMLElement>, onClose: () => void) {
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
  }, [open, box]);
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
