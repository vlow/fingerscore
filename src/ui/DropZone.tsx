import { useId, useState, type ChangeEvent, type DragEvent, type ReactNode, type Ref } from 'react';
import { Link } from 'react-router';
import type { Doc } from '../domain/types';
import { ACCEPT } from '../import';
import type { ParsedSong } from '../import/types';
import type { LibraryEntry } from '../state/library';
import { readImportFile } from './importFile';
import RightsNotice from './RightsNotice';
import s from './DropZone.module.css';

interface Props {
  onSong(song: ParsedSong): void;
  onContinue(): void;
  /** A saved sheet or the sheets of a library export (.json) were added to the library. */
  onSheet?(): void;
  /** "Show library" after a library import. */
  onShowLibrary?(): void;
  /** A saved sheet (.json) could not be added to the library: open it as the current sheet instead. */
  onUnsavedSheet?(doc: Doc, fileName: string): void;
  /** The file input, present while the zone is idle. */
  inputRef?: Ref<HTMLInputElement>;
  /** Shown under the idle zone's text, above the file input, so it takes its own clicks. */
  extra?: ReactNode;
}

type State =
  | { kind: 'idle' }
  | { kind: 'parsing'; file: string }
  | { kind: 'ready'; file: string; dropped: string[] }
  | { kind: 'sheet'; entry: LibraryEntry }
  | { kind: 'library'; message: string }
  | { kind: 'unsaved'; title: string; message: string }
  | { kind: 'error'; message: string };

export default function DropZone({ onSong, onContinue, onSheet, onShowLibrary, onUnsavedSheet, inputRef, extra }: Props) {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [drag, setDrag] = useState(false);
  const titleId = useId();
  const hintId = useId();

  async function readFile(file: File) {
    setState({ kind: 'parsing', file: file.name });
    const outcome = await readImportFile(file);
    switch (outcome.kind) {
      case 'song':
        onSong(outcome.song);
        setState({ kind: 'ready', file: file.name, dropped: outcome.song.dropped });
        break;
      case 'unsaved':
        onUnsavedSheet?.(outcome.doc, file.name);
        setState({ kind: 'unsaved', title: outcome.title, message: outcome.message });
        break;
      case 'sheet':
      case 'library':
        onSheet?.();
        setState(outcome);
        break;
      case 'error':
        setState(outcome);
        break;
    }
  }

  function onChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void readFile(file);
  }

  // Drops are handled here in every state, so a file dropped on a result never makes the browser open it.
  function onDragOver(e: DragEvent) {
    e.preventDefault();
    setDrag(true);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDrag(false);
    const file = e.dataTransfer.files[0];
    if (file && state.kind !== 'parsing') void readFile(file);
  }

  const reset = () => setState({ kind: 'idle' });

  return (
    <div
      className={s.zone}
      data-drag={drag || undefined}
      data-testid="drop-zone"
      onDragEnter={onDragOver}
      onDragOver={onDragOver}
      onDragLeave={() => setDrag(false)}
      onDrop={onDrop}
    >
      {state.kind === 'idle' && (
        <>
          <div className={s.content}>
            <div className={s.uploadIcon}>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M17 8l-5-5-5 5" /><path d="M12 3v12" />
              </svg>
            </div>
            <div id={titleId} className={s.title}>Drop a song or your sheets here</div>
            <div id={hintId} className={s.hint}>
              <span><b>Songs</b> · MIDI, MusicXML, MuseScore or ABC.</span>{' '}
              <span><b>Your sheets</b> · a saved sheet or an exported library (.json)</span>{' '}
              <span className={s.local}>Nothing is uploaded to a server. Everything stays in this browser.</span>
            </div>
            <span className={s.choose} aria-hidden="true">Choose a file</span>
          </div>
          <input
            ref={inputRef} type="file" accept={ACCEPT} className={s.input}
            aria-labelledby={titleId} aria-describedby={hintId}
            onChange={onChange}
          />
          {extra && <div className={s.extra}>{extra}</div>}
        </>
      )}
      {state.kind === 'parsing' && (
        <div className={s.content} role="status">
          <div className={s.result}>Reading {state.file} …</div>
        </div>
      )}
      {state.kind === 'ready' && (
        <div className={s.content}>
          <div className={s.check}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
          </div>
          <p className={s.result} role="status">{state.file} — Ready — next you pick the part to play.{state.dropped.map(d => ` ${d}`).join('')}</p>
          <div className={s.actions}>
            <button type="button" className={s.primary} data-primary="" onClick={onContinue}>Continue →</button>
            <button type="button" className={s.secondary} onClick={reset}>Choose another file</button>
          </div>
        </div>
      )}
      {state.kind === 'sheet' && (
        <div className={s.content}>
          <p className={s.result} role="status">✓ "{state.entry.title}" added to your sheets</p>
          <div className={s.actions}>
            <Link to={`/sheet?id=${encodeURIComponent(state.entry.id)}`} className={s.primary} data-primary="">Open sheet →</Link>
            <button type="button" className={s.secondary} onClick={reset}>Add another</button>
          </div>
        </div>
      )}
      {state.kind === 'library' && (
        <div className={s.content}>
          <p className={s.result} role="status">✓ {state.message}</p>
          <div className={s.actions}>
            <button type="button" className={s.primary} data-primary="" onClick={() => { reset(); onShowLibrary?.(); }}>Show library</button>
            <button type="button" className={s.secondary} onClick={reset}>Add another</button>
          </div>
        </div>
      )}
      {state.kind === 'unsaved' && (
        <div className={s.content}>
          <p className={s.result} role="status">✓ "{state.title}" opened — it could not be saved in this browser.</p>
          <div className={s.actions}>
            <Link to="/sheet" className={s.primary} data-primary="">Open sheet →</Link>
            <button type="button" className={s.secondary} onClick={reset}>Add another</button>
          </div>
          <p className={s.error} role="alert">{state.message}</p>
        </div>
      )}
      {state.kind === 'error' && (
        <div className={s.content} role="alert">
          <p className={s.error}>{state.message}</p>
          <button type="button" className={s.secondary} onClick={reset}>Try another file</button>
        </div>
      )}
      <RightsNotice className={s.notice} />
    </div>
  );
}
