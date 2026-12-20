import { useId, useRef, type ReactNode, type Ref } from 'react';
import { useModal } from './useModal';
import SheetHead, { type SheetNav } from './SheetHead';
import s from './BottomSheet.module.css';

interface Props {
  title: string;
  open: boolean;
  onClose(): void;
  children: ReactNode;
  nav?: SheetNav;
  /** The scrim's name; "Close {title}" by default. */
  closeLabel?: string;
  /** The heading, focusable, for a page that moves focus to it when its content changes. */
  titleRef?: Ref<HTMLHeadingElement>;
  /** Sits on the phone's tab bar instead of over it: the tab bar stays in view and takes taps (the More tab's sheet). */
  docked?: boolean;
}

/**
 * A sheet that slides up from the bottom over a scrim (the phone board's Key, Note and More sheets): a grabber, the
 * title and Done, or a header of its own (`nav`). It is modal: Tab stays inside, Esc, Done and a tap on the scrim close
 * it, and the focus goes back to the control that had it when the sheet opened.
 */
export default function BottomSheet({ title, open, onClose, children, nav, closeLabel, titleRef, docked = false }: Props) {
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  useModal(open, box, onClose);

  if (!open) return null;
  return (
    <div className={docked ? `${s.layer} ${s.docked}` : s.layer} data-print-hide="">
      <button type="button" className={s.scrim} data-scrim="" tabIndex={-1} aria-label={closeLabel ?? `Close ${title}`} onClick={onClose} />
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={s.sheet}>
        <span className={s.grabber} data-grabber="" aria-hidden="true" />
        <SheetHead look={s} titleId={titleId} title={title} onClose={onClose} nav={nav} titleRef={titleRef} />
        <div className={s.body}>{children}</div>
      </div>
    </div>
  );
}
