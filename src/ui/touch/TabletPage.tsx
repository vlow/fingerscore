import { useLayoutEffect, useRef, useState } from 'react';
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
