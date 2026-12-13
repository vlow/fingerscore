import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { DESKTOP_SCALE, scaleFit, type ScaleFormat } from '../../render/ScaleStaff';

/** The width of `el`'s content box: what a ResizeObserver reports as `contentRect.width`. */
function contentWidth(el: HTMLElement): number {
  const style = getComputedStyle(el);
  return el.clientWidth - (Number.parseFloat(style.paddingLeft) || 0) - (Number.parseFloat(style.paddingRight) || 0);
}

/**
 * The preview's line format and zoom (design 5): watches the content box of `ref`, the box the scale's lines fill, and
 * fits a scale whose key has `sig` accidentals to it. Re-renders only when the whole-pixel width changes. Before the
 * first measure, and with no width to measure, it returns the desktop format at zoom 1.
 */
export function useScaleFit(ref: RefObject<HTMLElement>, sig: number): { format: ScaleFormat; zoom: number } {
  const [width, setWidth] = useState(0);
  const last = useRef(width);   // read in the observer, so an unchanged width never calls setState
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (px: number) => {
      const next = Math.floor(Math.max(0, px));
      if (next === last.current) return;
      last.current = next;
      setWidth(next);
    };
    const observer = new ResizeObserver(entries => measure(entries[entries.length - 1].contentRect.width));
    observer.observe(el);
    measure(contentWidth(el));
    return () => observer.disconnect();
  }, [ref]);
  return useMemo(() => (width > 0 ? scaleFit(width, sig) : { format: DESKTOP_SCALE, zoom: 1 }), [width, sig]);
}
