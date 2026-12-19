import { useId, useLayoutEffect, useRef, useState, type ReactNode, type Ref, type RefObject } from 'react';
import { useModal } from './useModal';
import SheetHead, { type SheetNav } from './SheetHead';
import s from './TouchPopover.module.css';

interface Props {
  /** The control the popover hangs from: it opens under it, aligned to its right edge. */
  anchor: RefObject<HTMLElement>;
  open: boolean;
  onClose(): void;
  /** The heading beside Done, and the dialog's name. */
  title: string;
  children: ReactNode;
  /** A header of its own in place of Done, as BottomSheet's. */
  nav?: SheetNav;
  /** The outside layer's name; "Close {title}" by default. */
  closeLabel?: string;
  /** The heading, focusable, for a page that moves focus to it when its content changes. */
  titleRef?: Ref<HTMLHeadingElement>;
}

/** Room kept between the popover and the anchor or the window's edges (px). */
const GAP = 8;

interface Place { top: number; right: number }

/**
 * The tablet's popover (the iPad boards' "Share and more"): a box under its anchor with the title and Done. It is
 * modal like the phone's sheets: Tab stays inside, Esc, Done and a tap outside close it, and the focus goes back to the
 * anchor.
 */
export default function TouchPopover({ anchor, open, onClose, title, children, nav, closeLabel, titleRef }: Props) {
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Place>({ top: GAP, right: GAP });
  useModal(open, box, onClose);

  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const r = anchor.current?.getBoundingClientRect();
      if (r) setPlace({ top: r.bottom + GAP, right: Math.max(GAP, window.innerWidth - r.right) });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [open, anchor]);

  if (!open) return null;
  return (
    <div className={s.layer} data-print-hide="">
      <button type="button" className={s.outside} tabIndex={-1} aria-label={closeLabel ?? `Close ${title}`} onClick={onClose} />
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={s.box}
        style={{ top: place.top, right: place.right, maxHeight: `calc(100% - ${place.top + GAP}px)` }}>
        <SheetHead look={s} titleId={titleId} title={title} onClose={onClose} nav={nav} titleRef={titleRef} />
        <div className={s.body}>{children}</div>
      </div>
    </div>
  );
}
