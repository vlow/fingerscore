import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { DESKTOP_FORMAT, TOUCH_PAD, filledFormat, formatFor, type LineFormat, type SheetLayout } from '../../render/layout';
import { barAtTop, scrollYFor } from '../../render/readingPosition';

export interface PaperFit { format: LineFormat; zoom: number }

const DESKTOP_FIT: PaperFit = { format: DESKTOP_FORMAT, zoom: 1 };

/**
 * The line format and zoom for `innerPx` of room. Up to the desktop's line the zoom shrinks a system to the room; wider,
 * the paper stays at 1:1 and fills the room with more bars a line (design 5), as touch Play mode does.
 */
export function fitOf(innerPx: number): PaperFit {
  if (innerPx > DESKTOP_FORMAT.systemWidth) return { format: filledFormat(Math.floor(innerPx)), zoom: 1 };
  const format = formatFor(innerPx);
  return { format, zoom: Math.min(1, innerPx / format.systemWidth) };
}

function sameFormat(a: LineFormat, b: LineFormat): boolean {
  return a.systemWidth === b.systemWidth && a.maxBars === b.maxBars;
}

/** The width of `el`'s content box: what a ResizeObserver reports as `contentRect.width`. */
function contentWidth(el: HTMLElement): number {
  const style = getComputedStyle(el);
  return el.clientWidth - (Number.parseFloat(style.paddingLeft) || 0) - (Number.parseFloat(style.paddingRight) || 0);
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
      const was = last.current;
      if (sameFormat(was.format, next.format) && was.zoom === zoom) return;
      // An unchanged format keeps its object: the layout and the reading position compare formats by identity.
      last.current = { format: sameFormat(was.format, next.format) ? was.format : next.format, zoom };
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

/** The height of the sticky top bar (phone and tablet mark it `data-top-bar`); 0 without one. */
function stickyHeight(): number {
  return document.querySelector('[data-top-bar]')?.getBoundingClientRect().height ?? 0;
}

/**
 * Keeps the reading position across a change of line format (design 5): the window scrolls to the system that holds
 * the bar that was at the top, below the sticky top bar, before the sheet was laid out again. `paper` holds the systems' wrapper
 * (`[data-systems]`); the window is what scrolls. While the top of the window is above the systems, nothing moves.
 */
export function useReadingPosition(paper: RefObject<HTMLElement>, layout: SheetLayout, zoom: number, enabled: boolean) {
  const shown = useRef({ layout, zoom });
  const bar = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const onScroll = () => {
      const top = systemsTop(paper.current);
      bar.current = top === null ? null : barAtTop(shown.current.layout, window.scrollY, top, stickyHeight(), shown.current.zoom);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [paper, enabled]);

  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = { layout, zoom };
    if (!enabled || before.layout.format === layout.format || bar.current === null) return;
    const top = systemsTop(paper.current);
    if (top !== null) window.scrollTo({ top: scrollYFor(layout, bar.current, top, stickyHeight(), zoom) });
  }, [paper, layout, zoom, enabled]);
}
