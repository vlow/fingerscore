import { useSyncExternalStore } from 'react';

export type FormFactor = 'phone' | 'tabletPortrait' | 'tabletLandscape' | 'desktop';

const COARSE = '(pointer: coarse)';
/** Below this shorter side a touch screen is a phone, in either orientation. */
const PHONE_SHORT_SIDE = 500;
const TABLET_MIN_WIDTH = 768;
const LANDSCAPE_MIN_WIDTH = 1024;

/**
 * The layout for a viewport in CSS px and the primary pointer. Never the user agent.
 * A coarse pointer with a shorter side under 500 px is a phone, so an iPhone turned sideways keeps the phone layout.
 */
export function formFactorOf(width: number, height: number, coarse: boolean): FormFactor {
  if (width < TABLET_MIN_WIDTH || (coarse && Math.min(width, height) < PHONE_SHORT_SIDE)) return 'phone';
  if (!coarse) return 'desktop';
  return width < LANDSCAPE_MIN_WIDTH ? 'tabletPortrait' : 'tabletLandscape';
}

export function isTouchLayout(f: FormFactor): boolean {
  return f !== 'desktop';
}

function isCoarse(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(COARSE).matches;
}

/**
 * The form factor React reads, kept until the window or the pointer changes. Reading the window's size can make the
 * browser lay the page out first; every component that asks for the form factor asks on every render, so the reads
 * would lay out a long sheet many times while it is drawn. One listener for all components marks the kept value
 * `stale` on a change; it is also stale at the start and while nothing listens, since the window may then change unseen.
 */
let kept: FormFactor = 'desktop';
let stale = true;
const listeners = new Set<() => void>();
let query: MediaQueryList | undefined;

function snapshot(): FormFactor {
  if (stale) { kept = currentFormFactor(); stale = false; }
  return kept;
}

function changed() {
  stale = true;
  listeners.forEach(f => f());
}

function subscribe(onChange: () => void): () => void {
  if (listeners.size === 0) {
    query = typeof window.matchMedia === 'function' ? window.matchMedia(COARSE) : undefined;
    query?.addEventListener('change', changed);
    window.addEventListener('resize', changed);
  }
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
    if (listeners.size > 0) return;
    query?.removeEventListener('change', changed);
    window.removeEventListener('resize', changed);
    query = undefined;
    stale = true;
  };
}

/** The form factor right now, outside React (the entry point loads the frame before its first render). */
export function currentFormFactor(): FormFactor {
  return formFactorOf(window.innerWidth, window.innerHeight, isCoarse());
}

/** The current form factor. Only the primary pointer decides, never `any-pointer`. */
export function useFormFactor(): FormFactor {
  return useSyncExternalStore(subscribe, snapshot);
}
