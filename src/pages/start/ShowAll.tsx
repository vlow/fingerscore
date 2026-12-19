import { useEffect, useId, useRef, useState, type ChangeEvent, type MouseEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { SORTS, type SortBy } from '../../domain/libraryView';
import type { Family } from '../../domain/instruments';
import { useLibrary } from '../../ui/library/useLibrary';
import RightsNotice from '../../ui/RightsNotice';
import SheetList, { type SheetEdit } from './SheetList';
import type { StartParts } from './startParts';
import p from '../../ui/touch/TabletPage.module.css';
import a from './ShowAll.module.css';
import t from './TouchStart.module.css';

/**
 * What the home leaves in the history state for Show all: `fromHome` when Show all was opened from the home, so
 * "‹ Sheets" goes back instead of adding the home again; and New sheet's library import note, "2 sheets added to
 * your sheets".
 */
export interface ShowAllState { fromHome?: boolean; libraryNote?: string }

/**
 * The note a library import from New sheet brought along. Its history state is cleared, so a reload or Back does not
 * show it again; the note stays until the page is left or `clear` runs.
 */
function useArrivedNote(): [string, () => void] {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as ShowAllState | null;
  const inState = state?.libraryNote ?? '';
  const [note, setNote] = useState(inState);
  if (inState && inState !== note) setNote(inState);
  useEffect(() => {
    if (!inState) return;
    // Keep `fromHome`: "‹ Sheets" still needs it.
    navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, { replace: true, state: { fromHome: state?.fromHome } });
  }, [inState, state?.fromHome, location.pathname, location.search, location.hash, navigate]);
  return [note, () => setNote('')];
}

/**
 * Elements by sheet id, and a ref callback for each id that keeps the map up to date. The callbacks are made once per
 * id, so React does not detach and attach them again on every render.
 */
function useRefsById<T>() {
  const [refs] = useState(() => {
    const map = new Map<string, T>();
    const callbacks = new Map<string, (el: T | null) => void>();
    const refFor = (id: string) => {
      let cb = callbacks.get(id);
      if (!cb) {
        cb = el => { if (el) map.set(id, el); else map.delete(id); };
        callbacks.set(id, cb);
      }
      return cb;
    };
    return { map, refFor };
  });
  return refs;
}

/**
 * Show all (spec 7): the library on a phone or a tablet, at "/?view=all". Search, the instrument filter, the sort, the
 * sheets (rows or cards), export and import. Edit shows each sheet's delete button, which asks before it deletes; the
 * shell's toast offers Undo.
 */
export default function ShowAll({ parts, phone }: { parts: StartParts; phone: boolean }) {
  const headingId = useId();
  const location = useLocation();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  // A control that takes focus after the next render: a restored sheet's link, or the delete button of a sheet kept.
  const [focus, setFocus] = useState<{ id: string; on: 'link' | 'bin' } | null>(null);
  const links = useRefsById<HTMLAnchorElement>();
  const bins = useRefsById<HTMLButtonElement>();
  const back = useRef<HTMLAnchorElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [arrived, clearArrived] = useArrivedNote();
  const lib = useLibrary({
    version: parts.libraryVersion,
    view: 'all',
    // Focus moves before the toast appears; the toast returns focus here when it goes away.
    onDeleted: neighbour => (neighbour ? links.map.get(neighbour.id) : back.current)?.focus(),
    onRestored: entry => setFocus({ id: entry.id, on: 'link' }),
  });
  const { entries, shown, fam, families, confirmId } = lib;

  useEffect(() => {
    if (focus === null) return;
    (focus.on === 'link' ? links : bins).map.get(focus.id)?.focus();
    setFocus(null);
  }, [focus]);

  function toggleEdit() {
    lib.keep();
    setEditing(!editing);
  }

  function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    clearArrived();
    void lib.importSheets(file);
  }

  const edit: SheetEdit | undefined = editing ? {
    confirmId,
    onAsk: lib.ask,
    onKeep: id => { lib.keep(); setFocus({ id, on: 'bin' }); },
    onDelete: lib.remove,
    binRef: bins.refFor,
  } : undefined;
  const has = entries.length > 0;
  // With the last sheet gone there is nothing to edit: a later import starts out of Edit mode.
  if (!has && editing) setEditing(false);
  const editButton = (className: string) => has && (
    <button type="button" className={className} onClick={toggleEdit}>{editing ? 'Done' : 'Edit'}</button>
  );
  const chips: { label: string; fam: Family | null }[] = [
    { label: `All ${entries.length}`, fam: null },
    ...families.map(c => ({ label: `${c.fam} ${c.count}`, fam: c.fam })),
  ];
  const note = lib.note || arrived;

  const body = (
    <section aria-labelledby={headingId} className={a.body}>
      <p role="status" className={a.note}>{note && `✓ ${note}`}</p>
      {lib.error && <p role="alert" className={t.alert}>{lib.error}</p>}
      {has && (
        <>
          <input
            type="search" className={a.search} value={lib.query} onChange={e => lib.setQuery(e.target.value)}
            placeholder="Search titles or instruments" aria-label="Search your sheets"
          />
          <div className={a.filters}>
            <div role="group" aria-label="Filter by instrument" className={a.chips}>
              {chips.map(c => (
                <button key={c.label} type="button" className={a.chip} aria-pressed={c.fam === fam} onClick={() => lib.setFam(c.fam)}>
                  {c.label}
                </button>
              ))}
            </div>
            <label className={a.sort}>
              Sort
              <select value={lib.sort} onChange={e => lib.setSort(e.target.value as SortBy)}>
                {SORTS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </label>
          </div>
          <SheetList entries={shown} now={lib.now} phone={phone} edit={edit} linkRef={links.refFor} />
        </>
      )}
      {has && shown.length === 0 && <p className={a.none}>No sheets match your search.</p>}
      {!has && <p className={a.none}>No sheets saved in this browser yet.</p>}
      <div className={a.foot}>
        {has && <button type="button" className={a.footButton} onClick={lib.exportAll}>Export all as JSON</button>}
        <button type="button" className={a.footButton} onClick={() => fileInput.current?.click()}>Import sheets</button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden tabIndex={-1} aria-label="Import sheets" onChange={importFile} />
      </div>
      <p className={a.stored}>Stored only in this browser.</p>
      <RightsNotice />
    </section>
  );

  // Opened from the home, "‹ Sheets" is Back, so the history keeps one home; reached by address, it replaces Show all.
  const fromHome = (location.state as ShowAllState | null)?.fromHome === true;
  const goBack = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!fromHome) return;
    e.preventDefault();
    navigate(-1);
  };
  const backLink = (className: string): ReactNode => (
    <Link ref={back} to="/" replace onClick={goBack} className={className}>‹ Sheets</Link>
  );

  if (phone) {
    return (
      <div className={t.page}>
        <div className={a.bar}>
          {backLink(a.barLink)}
          {editButton(a.barLink)}
        </div>
        <h1 id={headingId} className={a.title}>Your sheets</h1>
        {body}
      </div>
    );
  }
  return (
    <div className={p.page}>
      <header className={p.top}>
        <div role="group" aria-label="Your sheets tools" className={p.toolbar}>
          {backLink(p.tool)}
          <h1 id={headingId} className={`${p.title} ${a.toolbarTitle}`}>Your sheets</h1>
          {editButton(p.tool)}
        </div>
      </header>
      <div className={`${p.column} ${t.column}`}>{body}</div>
    </div>
  );
}
