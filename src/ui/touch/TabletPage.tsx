import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import s from './TabletPage.module.css';

/** The sticky toolbar's height, for `--tablet-top`: the inspector on the side stays in view below it. */
export function useTopHeight() {
  const ref = useRef<HTMLElement>(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setHeight(el.offsetHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, []);
  return { ref, height };
}

/** The inspector's Fingering card while no note's fingering shows. */
export const NoNoteSelected = () => (
  <div className={s.empty}>
    <strong className={s.emptyTitle}>No note selected</strong>
    <span className={s.emptyText}>Tap a note to see its fingering here.</span>
  </div>
);

/**
 * The toolbar's title with a menu under it: "Scales" over "Alto sax (E♭) ⌄". `menu` renders the system's select with the
 * class it is given, its label for screen readers; it lies over `name`, invisible, and a tap opens the system's menu.
 * The title is hidden from screen readers: the page's own heading names it.
 */
export const TitleMenu = ({ title, name, menu }: { title: string; name: string; menu(selectClass: string): ReactNode }) => (
  <div className={s.titleBlock}>
    <span className={s.pageTitle} aria-hidden="true">{title}</span>
    <span className={s.instPick}>
      <span className={s.instName} aria-hidden="true">
        {name}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </span>
      {menu(s.instSelect)}
    </span>
  </div>
);
