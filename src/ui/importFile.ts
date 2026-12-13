import { importedMessage, importMessage, readImport } from '../domain/persistence';
import type { Doc } from '../domain/types';
import { ACCEPT, parseFile } from '../import';
import { ImportError, type ParsedSong } from '../import/types';
import { addSheets, saveEntry, type LibraryEntry } from '../state/library';

/** The song extensions, for a file input that takes songs only. */
export const ACCEPT_SONGS = ACCEPT.split(',').filter(ext => ext !== '.json').join(',');
/** Saved sheets and library exports, for a file input that takes sheets only. */
export const ACCEPT_SHEETS = '.json';

export type ImportOutcome =
  | { kind: 'song'; song: ParsedSong }
  | { kind: 'sheet'; entry: LibraryEntry }
  | { kind: 'library'; message: string }
  | { kind: 'unsaved'; doc: Doc; title: string; message: string }
  | { kind: 'error'; message: string };

export function errorMessage(e: unknown, file: string): string {
  return e instanceof ImportError ? e.userMessage : `"${file}" could not be read.`;
}

const isSheetFile = (name: string) => name.toLowerCase().endsWith('.json');

/**
 * Reads a saved sheet or a library export and adds it to the library. A single sheet whose save fails comes back
 * with the storage message, to be opened unsaved; a library that cannot be stored is an error.
 */
async function addSheet(file: File): Promise<ImportOutcome> {
  const parsed = await readImport(file);
  if (!parsed.ok) return { kind: 'error', message: importMessage(file.name, parsed.reason) };
  if (parsed.kind === 'library') {
    const added = addSheets(parsed.sheets);
    return added.ok
      ? { kind: 'library', message: importedMessage(added.entries.length, parsed.skipped) }
      : { kind: 'error', message: added.message };
  }
  const saved = saveEntry(parsed.doc, null);
  return saved.ok
    ? { kind: 'sheet', entry: saved.entry }
    : { kind: 'unsaved', doc: parsed.doc, title: parsed.doc.title.trim() || 'Untitled sheet', message: saved.message };
}

/** Reads a dropped or chosen file: a `.json` is a sheet or a library, anything else a song. */
export async function readImportFile(file: File): Promise<ImportOutcome> {
  if (isSheetFile(file.name)) return addSheet(file);
  try {
    return { kind: 'song', song: await parseFile(file) };
  } catch (err) {
    return { kind: 'error', message: errorMessage(err, file.name) };
  }
}
