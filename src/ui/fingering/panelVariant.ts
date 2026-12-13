/** Where the Fingering panel shows: beside the desktop sheet, in the phone's Note sheet, or in the tablet's inspector. */
export type FingeringVariant = 'panel' | 'sheet' | 'inspector';

/** The Note sheet's and the inspector's title for a note or a rest (the phone board: "{note} · fingering"). */
export function fingeringTitle(note: { name: string; rest: boolean }): string {
  return note.rest ? 'Rest' : `${note.name} · fingering`;
}
