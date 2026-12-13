import { useSyncExternalStore } from 'react';
import { ENTERED_KEY, LIBRARY_KEY } from './storageKeys';
import { readJSON, readText, writeText } from './storage';

const listeners = new Set<() => void>();
/** Holds the flag for this session when storage is blocked. */
let enteredInMemory = false;

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => { listeners.delete(onChange); };
}

/**
 * True until the visitor has entered the app: tapped "Open fingerscore" or saved a sheet.
 * Says nothing about the form factor; the caller decides whether the landing page applies.
 */
export function landingWanted(): boolean {
  if (enteredInMemory || readText('local', ENTERED_KEY) !== null) return false;
  const library = readJSON<unknown>('local', LIBRARY_KEY);
  if (Array.isArray(library) && library.length > 0) enteredInMemory = true; // a sheet stays a reason, even if deleted later
  return !enteredInMemory;
}

export function markEntered(): void {
  enteredInMemory = true;
  writeText('local', ENTERED_KEY, '1');
  for (const l of listeners) l();
}

export function useLanding(): { landing: boolean; enter(): void } {
  const landing = useSyncExternalStore(subscribe, landingWanted, () => false);
  return { landing, enter: markEntered };
}
