import { useEffect, useState, type RefObject } from 'react';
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

/**
 * Watches `ref`'s content box, less the touch padding, and fits the paper to it. Re-renders only when the format or
 * the zoom (to 0.01) changes. Disabled, it returns the desktop format at zoom 1.
 */
export function usePaperFit(ref: RefObject<HTMLElement>, enabled: boolean): PaperFit {
  const [fit, setFit] = useState<PaperFit>(DESKTOP_FIT);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    const measure = (width: number) => {
      const next = fitOf(Math.max(0, width - 2 * TOUCH_PAD));
      const zoom = Math.round(next.zoom * 100) / 100;
      setFit(prev => prev.format === next.format && prev.zoom === zoom ? prev : { format: next.format, zoom });
    };
    const observer = new ResizeObserver(entries => measure(entries[entries.length - 1].contentRect.width));
    observer.observe(el);
    measure(el.clientWidth);
    return () => observer.disconnect();
  }, [ref, enabled]);
  return enabled ? fit : DESKTOP_FIT;
}
