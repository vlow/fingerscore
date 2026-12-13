import { ZOOM } from '../domain/playMode';
import { isTouchLayout, type FormFactor } from '../shell/formFactor';
import { readJSON, writeJSON } from '../shell/storage';

const KEY = 'fingerscore.playmode';

/**
 * Play mode's view preferences, kept per device: paper zoom in percent, and whether touch Play mode skips the card that
 * says what a tap does when it opens. The tempo is per sheet (playTempos.ts).
 */
export interface PlayModePrefs { zoom: number; hideTouchCard: boolean }

function readRaw(): Partial<Record<keyof PlayModePrefs, unknown>> {
  return readJSON<Partial<Record<keyof PlayModePrefs, unknown>> | null>('local', KEY) ?? {};
}

/** The stored zoom, or null when there is none, or it is not a number in range: the form factor's default then applies. */
export function readStoredZoom(): number | null {
  const { zoom } = readRaw();
  return typeof zoom === 'number' && Number.isFinite(zoom) && zoom >= ZOOM.min && zoom <= ZOOM.max ? zoom : null;
}

/** True when the player chose not to see the touch card when Play mode opens. */
export function readHideTouchCard(): boolean {
  return readRaw().hideTouchCard === true;
}

/** Stores the preferences given and keeps the others. */
export function writePlayModePrefs(p: Partial<PlayModePrefs>): void {
  writeJSON('local', KEY, { ...readRaw(), ...p });
}

/** The zoom Play mode opens at when none is stored: small on a phone, 100 % on a tablet, 125 % on the desktop. */
export function defaultZoom(formFactor: FormFactor): number {
  if (formFactor === 'phone') return ZOOM.min;
  return isTouchLayout(formFactor) ? 100 : ZOOM.initial;
}
