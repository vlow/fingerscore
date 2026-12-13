import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import w from './SwipeRow.module.css';

/** Whether `el` lies outside its row's visible part, sideways. */
function hiddenSideways(el: Element, row: Element): boolean {
  const r = row.getBoundingClientRect();
  const c = el.getBoundingClientRect();
  return c.left < r.left || c.right > r.right;
}

/**
 * A row of chips that swipes sideways inside itself (Scales design 4.1, 4.3; Fingerings design 6): the pressed chip
 * scrolls into view when `current` changes and it is out of sight. The row fades out at a side with more chips, and a
 * short teal pill under it follows the scroll; a row that fits shows neither. The marks are set on the element, not in
 * state, so a swipe re-renders nothing: data-overflow, data-start and data-end on the box, and --swipe-progress from 0 to 1.
 * With `heading`, a small heading over the row names it (and `hint` follows it); else `label` names the row unseen.
 * With `bleed`, the row reaches the screen's edges, as on the phone.
 */
export default function SwipeRow({ label, heading = false, hint, bleed = false, className, current, children }: {
  label: string; heading?: boolean; hint?: ReactNode; bleed?: boolean; className?: string; current: unknown; children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const headId = useId();
  const update = useRef(() => {});

  useLayoutEffect(() => {
    const el = row.current;
    const marks = box.current;
    if (!el || !marks) return undefined;
    const mark = (name: string, on: boolean) => { if (on) marks.setAttribute(name, ''); else marks.removeAttribute(name); };
    update.current = () => {
      const max = el.scrollWidth - el.clientWidth;
      const x = el.scrollLeft;
      mark('data-overflow', max > 1);
      mark('data-start', max > 1 && x > 1);
      mark('data-end', max > 1 && x < max - 1);
      marks.style.setProperty('--swipe-progress', String(max > 1 ? Math.min(1, Math.max(0, x / max)) : 0));
    };
    const run = () => update.current();
    el.addEventListener('scroll', run, { passive: true });
    if (typeof ResizeObserver === 'undefined') return () => el.removeEventListener('scroll', run);
    const resize = new ResizeObserver(run);
    resize.observe(el);
    return () => { el.removeEventListener('scroll', run); resize.disconnect(); };
  }, []);
  // Other chips (another instrument's keys) change the row's width without resizing it: measure after every render.
  useLayoutEffect(() => update.current());

  useLayoutEffect(() => {
    const el = row.current;
    const pressed = el?.querySelector('[aria-pressed="true"]');
    if (el && pressed && hiddenSideways(pressed, el)) pressed.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [current]);

  return (
    <div ref={box} className={className ? `${w.box} ${className}` : w.box}>
      {heading && (
        <div className={w.head}>
          <span id={headId} className={w.title}>{label}</span>
          {hint && <span className={w.hint}>{hint}</span>}
        </div>
      )}
      <div ref={row} role="group" aria-label={heading ? undefined : label} aria-labelledby={heading ? headId : undefined}
        className={bleed ? `${w.row} ${w.bleed}` : w.row}>
        {children}
      </div>
      <div className={w.track} aria-hidden="true"><span className={w.pill} /></div>
    </div>
  );
}
