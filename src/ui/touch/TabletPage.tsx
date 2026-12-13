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
 * The instrument's name with a chevron, and the system's select over it, invisible and 44 px tall: a tap opens the
 * system's menu. `menu` renders the select with the class it is given, its label for screen readers. With `large`, the
 * phone's size, under the frame's large title.
 */
export const InstrumentMenu = ({ name, menu, large = false }: { name: string; menu(selectClass: string): ReactNode; large?: boolean }) => (
  <span className={large ? `${s.instPick} ${s.instLarge}` : s.instPick}>
    <span className={s.instName} aria-hidden="true">
      {name}
      <svg width={large ? 16 : 14} height={large ? 16 : 14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </span>
    {menu(s.instSelect)}
  </span>
);

/**
 * The toolbar's title with the instrument menu under it: "Scales" over "Alto sax (E♭) ⌄". The title is hidden from
 * screen readers: the page's own heading names it.
 */
export const TitleMenu = ({ title, name, menu }: { title: string; name: string; menu(selectClass: string): ReactNode }) => (
  <div className={s.titleBlock}>
    <span className={s.pageTitle} aria-hidden="true">{title}</span>
    <InstrumentMenu name={name} menu={menu} />
  </div>
);
