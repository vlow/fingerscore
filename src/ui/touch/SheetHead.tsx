import type { ReactNode, Ref } from 'react';

/** A header of its own in place of Done: a control on the left (Cancel, ‹ Back), the title, an action on the right. */
export interface SheetNav { left: ReactNode; right?: ReactNode }

/** The CSS-module classes of the sheet or popover the header sits in. */
type Look = Readonly<Record<string, string>>;

/**
 * The header of a BottomSheet or a TouchPopover: the title and Done; or, with `nav`, the left control, the title in the
 * middle, focusable, and the action on the right.
 */
export default function SheetHead({ look, titleId, title, onClose, nav, titleRef }: {
  look: Look; titleId: string; title: string; onClose(): void; nav?: SheetNav; titleRef?: Ref<HTMLHeadingElement>;
}) {
  if (!nav) {
    return (
      <div className={look.head}>
        <h2 ref={titleRef} id={titleId} className={look.title}>{title}</h2>
        <button type="button" className={look.done} onClick={onClose}>Done</button>
      </div>
    );
  }
  return (
    <div className={`${look.head} ${look.nav}`}>
      <div className={look.left}>{nav.left}</div>
      <h2 ref={titleRef} id={titleId} tabIndex={-1} className={look.title}>{title}</h2>
      <div className={look.right}>{nav.right}</div>
    </div>
  );
}
