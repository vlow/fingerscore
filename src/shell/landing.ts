import { useSyncExternalStore } from 'react';
import { ENTERED_KEY, LIBRARY_KEY } from './storageKeys';
import { readJSON, readText, writeText } from './storage';

const listeners = new Set<() => void>();
/** Holds the flag for this session when storage is blocked. */
let enteredInMemory = false;
/** The visitor asked to see the landing page again (Welcome): it shows until they enter the app once more. */
let revisiting = false;

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => { listeners.delete(onChange); };
}

/**
 * True until the visitor has entered the app: tapped "Open fingerscore" or saved a sheet.
 * Says nothing about the form factor; the caller decides whether the landing page applies.
 */
export function landingWanted(): boolean {
  if (revisiting) return true;
  if (enteredInMemory || readText('local', ENTERED_KEY) !== null) return false;
  const library = readJSON<unknown>('local', LIBRARY_KEY);
  if (Array.isArray(library) && library.length > 0) enteredInMemory = true; // a sheet stays a reason, even if deleted later
  return !enteredInMemory;
}

export function markEntered(): void {
  revisiting = false;
  enteredInMemory = true;
  writeText('local', ENTERED_KEY, '1');
  for (const l of listeners) l();
}

/**
 * Welcome: "/" shows the landing page again, for this visit, whatever the device remembers. Open, or saving a sheet,
 * enters the app as on a first visit. The flag in storage stays, so a reload goes straight to the home.
 */
export function revisitLanding(): void {
  revisiting = true;
  for (const l of listeners) l();
}

/** The visitor tapped Open on the landing page; the home has not taken focus yet. */
let arriving = false;

/** Open on the landing page: enters the app, and the home that shows next takes focus once (`takeArrival`). */
export function enterFromLanding(): void {
  arriving = true;
  markEntered();
}

/** True once after `enterFromLanding`: the home moves focus to its heading. A later visit to the home leaves focus be. */
export function takeArrival(): boolean {
  const was = arriving;
  arriving = false;
  return was;
}

export function useLanding(): { landing: boolean; enter(): void } {
  const landing = useSyncExternalStore(subscribe, landingWanted, () => false);
  return { landing, enter: markEntered };
}
