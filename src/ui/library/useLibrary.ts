import { useEffect, useMemo, useRef, useState } from 'react';
import type { Family } from '../../domain/instruments';
import { familyCounts, viewEntries, type SortBy, type ViewOptions } from '../../domain/libraryView';
import { importedMessage, importMessage, LIBRARY_FILE_NAME, readImport, serializeLibrary } from '../../domain/persistence';
import { deleteWithUndo } from '../../state/deleteWithUndo';
import { addSheets, listEntries, saveEntry, type LibraryEntry } from '../../state/library';
import { downloadText } from '../download';

/** The strip is one line of music: four bars, one sheet each, wide enough for Open, Play mode and the bin on one line. */
export const BARS = 4;

export interface UseLibraryOptions {
  /** Changes when the library was changed outside the view (a sheet dropped on the drop zone). */
  version: number;
  /** 'strip' shows the four newest sheets; 'all' the searched, filtered and sorted library. */
  view: 'strip' | 'all';
  /** A sheet was deleted. `neighbour` is the one that keeps focus: the next one, else the previous one. */
  onDeleted?(neighbour: LibraryEntry | undefined): void;
  /** Undo put a sheet back. `beyondStrip`: the strip does not show it, so the caller has to open the library view. */
  onRestored?(entry: LibraryEntry, beyondStrip: boolean): void;
}

/** The library's behaviour, without markup: search, family filter, sort, delete with confirm and Undo, import, export. */
export function useLibrary({ version, view, onDeleted, onRestored }: UseLibraryOptions) {
  const [changed, setChanged] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // What the last import added.
  const [note, setNote] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const [query, setQuery] = useState('');
  const [rawFam, setFam] = useState<Family | null>(null);
  const [sort, setSort] = useState<SortBy>('recent');
  // The time-ago text is computed when the library is read: on mount and after each change.
  const { entries, now } = useMemo(() => ({ entries: listEntries(), now: new Date() }), [version, changed]);

  const families = familyCounts(entries);
  // A family filter whose last sheet is gone no longer applies.
  const fam = rawFam !== null && families.some(c => c.fam === rawFam) ? rawFam : null;
  const options: ViewOptions = { query, fam, sort };
  const shown = view === 'all' ? viewEntries(entries, options) : entries.slice(0, BARS);
  // Undo runs later, from the toast: it reads the view as it is then.
  const latest = useRef({ view, options });
  latest.current = { view, options };

  // A change from outside (a drop-zone import) is a successful library write: the storage alert is stale.
  useEffect(() => { setError(null); }, [version]);

  function resetFilter() {
    setQuery('');
    setFam(null);
  }

  /** Clears the search, the filter, an open confirmation and the import note: the view is closing. */
  function reset() {
    resetFilter();
    setConfirmId(null);
    setNote('');
  }

  function remove(id: string) {
    const at = shown.findIndex(e => e.id === id);
    const neighbour = shown[at + 1] ?? shown[at - 1];
    setConfirmId(null);
    deleteWithUndo(id, {
      onChanged: () => setChanged(n => n + 1),
      onDeleted: () => {
        setError(null);
        onDeleted?.(neighbour);
      },
      onUndoable: run => setUndo(() => () => { setUndo(null); run(); }),
      // The restored sheet must be on screen: beyond the strip the caller opens the library view, and a
      // search or filter that hides it is cleared.
      onRestored: entry => {
        setError(null);
        setUndo(null);
        const all = listEntries();
        const current = latest.current;
        let beyondStrip = false;
        if (current.view === 'all') {
          if (!viewEntries(all, current.options).some(e => e.id === entry.id)) resetFilter();
        } else if (all.findIndex(e => e.id === entry.id) >= BARS) {
          resetFilter();
          beyondStrip = true;
        }
        onRestored?.(entry, beyondStrip);
      },
      onFailed: setError,
    });
  }

  function exportAll() {
    downloadText(LIBRARY_FILE_NAME, serializeLibrary(listEntries()));
  }

  async function importSheets(file: File) {
    setError(null);
    setNote('');
    const parsed = await readImport(file);
    if (!parsed.ok) { setError(importMessage(file.name, parsed.reason)); return; }
    if (parsed.kind === 'sheet') {
      const saved = saveEntry(parsed.doc, null);
      if (!saved.ok) { setError(saved.message); return; }
      setNote(`"${saved.entry.title}" added to your sheets`);
    } else {
      const added = addSheets(parsed.sheets);
      if (!added.ok) { setError(added.message); return; }
      setNote(importedMessage(added.entries.length, parsed.skipped));
    }
    setChanged(n => n + 1);
  }

  return {
    entries, shown, now,
    query, setQuery, fam, setFam, families, sort, setSort,
    confirmId, ask: (id: string) => setConfirmId(id), keep: () => setConfirmId(null), remove, undo,
    error, note, reset, importSheets, exportAll,
  };
}
