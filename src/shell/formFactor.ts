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

function subscribe(onChange: () => void): () => void {
  const query = typeof window.matchMedia === 'function' ? window.matchMedia(COARSE) : undefined;
  query?.addEventListener('change', onChange);
  window.addEventListener('resize', onChange);
  return () => {
    query?.removeEventListener('change', onChange);
    window.removeEventListener('resize', onChange);
  };
}

/** The form factor right now, outside React (the entry point loads the frame before its first render). */
export function currentFormFactor(): FormFactor {
  return formFactorOf(window.innerWidth, window.innerHeight, isCoarse());
}

/** The current form factor. Only the primary pointer decides, never `any-pointer`. */
export function useFormFactor(): FormFactor {
  return useSyncExternalStore(subscribe, currentFormFactor);
}
