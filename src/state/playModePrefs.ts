import { ZOOM } from '../domain/playMode';
import { isTouchLayout, type FormFactor } from '../shell/formFactor';
import { readJSON, writeJSON } from '../shell/storage';

const KEY = 'fingerscore.playmode';

/** Play mode's view preferences, kept per device: paper zoom in percent. The tempo is per sheet (playTempos.ts). */
export interface PlayModePrefs { zoom: number }

/** The stored zoom, or null when there is none, or it is not a number in range: the form factor's default then applies. */
export function readStoredZoom(): number | null {
  const raw = readJSON<Partial<Record<keyof PlayModePrefs, unknown>> | null>('local', KEY);
  const zoom = raw?.zoom;
  return typeof zoom === 'number' && Number.isFinite(zoom) && zoom >= ZOOM.min && zoom <= ZOOM.max ? zoom : null;
}

export function writePlayModePrefs(p: PlayModePrefs): void {
  writeJSON('local', KEY, p);
}

/** The zoom Play mode opens at when none is stored: small on a phone, 100 % on a tablet, 125 % on the desktop. */
export function defaultZoom(formFactor: FormFactor): number {
  if (formFactor === 'phone') return ZOOM.min;
  return isTouchLayout(formFactor) ? 100 : ZOOM.initial;
}
