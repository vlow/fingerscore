import type { SheetLayout } from './layout';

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
 * The first bar of the system at the top of the visible sheet, below a sticky bar of `header` px: `scrollY` is the
 * window's scroll, `systemsTop` the wrapper's offset from the document's top. Null while the visible top is above the
 * systems: nothing to keep.
 */
export function barAtTop(layout: SheetLayout, scrollY: number, systemsTop: number, header: number, zoom: number): number | null {
  const into = scrollY + header - systemsTop;
  return into > 0 ? topBar(layout, into, zoom) : null;
}

/** The window scroll that puts the system holding `bar` just below a sticky bar of `header` px. */
export function scrollYFor(layout: SheetLayout, bar: number, systemsTop: number, header: number, zoom: number): number {
  return systemsTop + systemTopOf(layout, bar, zoom) - header;
}
