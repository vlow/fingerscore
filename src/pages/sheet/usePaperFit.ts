import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { DESKTOP_FORMAT, formatFor, type LineFormat, type SheetLayout } from '../../render/layout';

export interface PaperFit { format: LineFormat; zoom: number }

/** The touch paper's side padding (px); the systems get the container's width minus both sides. */
const TOUCH_PAD = 16;

const DESKTOP_FIT: PaperFit = { format: DESKTOP_FORMAT, zoom: 1 };

/** The line format and zoom for `innerPx` of room: the zoom shrinks a system to the room and never enlarges it. */
export function fitOf(innerPx: number): PaperFit {
  const format = formatFor(innerPx);
  return { format, zoom: Math.min(1, innerPx / format.systemWidth) };
}

/**
 * The first bar of the system at the top of the view. `scrollTop` is in px from the top of the systems' wrapper (the
 * caller subtracts the wrapper's own offset); `zoom` is the wrapper's CSS zoom. A system counts as at the top until
 * its bottom has scrolled past.
 */
export function topBar(layout: SheetLayout, scrollTop: number, zoom: number): number {
  const { systems } = layout;
  const at = systems.find(s => (s.y + s.height) * zoom > scrollTop) ?? systems[systems.length - 1];
  return at.bars[0].bar;
}

/**
 * The scrollTop, in px from the top of the systems' wrapper (the caller adds the wrapper's own offset), that puts the
 * system holding `bar` at the top. A bar past the end gives the last system.
 */
export function systemTopOf(layout: SheetLayout, bar: number, zoom: number): number {
  const { systems } = layout;
  const at = systems.find(s => s.bars.some(b => b.bar === bar)) ?? systems[systems.length - 1];
  return at.y * zoom;
}

/** The width of `el`'s content box: what a ResizeObserver reports as `contentRect.width`. */
function contentWidth(el: HTMLElement): number {
  const style = getComputedStyle(el);
  return el.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
}

/**
 * Watches `ref`'s content box, less the touch padding, and fits the paper to it. `ref` is the paper's unpadded
 * container: the 2 x 16 px subtracted stands for the paper's own touch padding, which sits inside it. Re-renders only when the format or
 * the zoom (to 0.01) changes. Disabled, it returns the desktop format at zoom 1.
 */
export function usePaperFit(ref: RefObject<HTMLElement>, enabled: boolean): PaperFit {
  const [fit, setFit] = useState<PaperFit>(DESKTOP_FIT);
  const last = useRef(fit);   // read in the observer, so an unchanged fit never calls setState
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    const measure = (width: number) => {
      const next = fitOf(Math.max(0, width - 2 * TOUCH_PAD));
      const zoom = Math.round(next.zoom * 100) / 100;
      if (last.current.format === next.format && last.current.zoom === zoom) return;
      last.current = { format: next.format, zoom };
      setFit(last.current);
    };
    const observer = new ResizeObserver(entries => measure(entries[entries.length - 1].contentRect.width));
    observer.observe(el);
    measure(contentWidth(el));
    return () => observer.disconnect();
  }, [ref, enabled]);
  return enabled ? fit : DESKTOP_FIT;
}

/** The top of the systems' wrapper in `paper`, in px from the top of the document; null without one. */
function systemsTop(paper: HTMLElement | null): number | null {
  const systems = paper?.querySelector('[data-systems]');
  return systems ? systems.getBoundingClientRect().top + window.scrollY : null;
}

/**
 * Keeps the reading position across a change of line format (design 5): the window scrolls to the system that holds
 * the bar that was at the top before the sheet was laid out again. `paper` holds the systems' wrapper
 * (`[data-systems]`); the window is what scrolls. While the top of the window is above the systems, nothing moves.
 */
export function useReadingPosition(paper: RefObject<HTMLElement>, layout: SheetLayout, zoom: number, enabled: boolean) {
  const shown = useRef({ layout, zoom });
  const bar = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const onScroll = () => {
      const top = systemsTop(paper.current);
      const into = top === null ? 0 : window.scrollY - top;
      bar.current = into > 0 ? topBar(shown.current.layout, into, shown.current.zoom) : null;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [paper, enabled]);

  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = { layout, zoom };
    if (!enabled || before.layout.format === layout.format || bar.current === null) return;
    const top = systemsTop(paper.current);
    if (top !== null) window.scrollTo({ top: top + systemTopOf(layout, bar.current, zoom) });
  }, [paper, layout, zoom, enabled]);
}
