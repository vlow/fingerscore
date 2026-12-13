import { useEffect, useId, useRef, useState, type ChangeEvent, type RefObject } from 'react';
import { Link, useNavigate } from 'react-router';
import { TUNES } from '../../content/tunes';
import type { ParsedSong } from '../../import/types';
import { lazyModule, lazyView } from '../../shell/lazy';
import { ACCEPT_SHEETS, ACCEPT_SONGS, readImportFile } from '../../ui/importFile';
import BottomSheet from '../../ui/touch/BottomSheet';
import TouchPopover from '../../ui/touch/TouchPopover';
import type { ShowAllState } from './ShowAll';
import type { StartParts } from './startParts';
import sr from '../../styles/srOnly.module.css';
import n from './NewSheet.module.css';

interface Props {
  parts: StartParts;
  phone: boolean;
  open: boolean;
  onClose(): void;
  /** The tablet's New sheet button: the popover hangs from it. */
  anchor: RefObject<HTMLElement>;
  /** A song or sheet dropped on the tablet's drop line: it is read as soon as the New sheet opens with it. */
  dropped?: File | null;
}

/** What the New sheet shows under its file rows: nothing, the file being read, a sheet opened unsaved, or an error. */
type Status =
  | { kind: 'idle' }
  | { kind: 'reading'; file: string }
  | { kind: 'unsaved'; title: string; message: string }
  | { kind: 'error'; message: string };

const IDLE: Status = { kind: 'idle' };

/**
 * Choose a part is a chunk of its own, shared with the Tracks page: the home loads it only when a song needs a part
 * chosen. While it loads the sheet says so; a failed load shows the reload notice in the sheet.
 */
export const choosePartModule = lazyModule(() => import('./ChoosePart').then(m => m.default));
const ChoosePart = lazyView(choosePartModule, { compact: true, fallback: <p role="status" className={n.status}>Loading…</p> });

/** A file input dressed as a row: the label is the row, the input stays for keyboards and screen readers. */
function FileRow({ label, accept, onFile }: { label: string; accept: string; onFile(file: File): void }) {
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onFile(file);
  };
  return (
    <label className={n.row}>
      <input type="file" accept={accept} className={sr.srOnly} onChange={onChange} />
      {label}
    </label>
  );
}

function StatusLine({ status }: { status: Status }) {
  switch (status.kind) {
    case 'reading':
      return <p role="status" className={n.status}>Reading {status.file}…</p>;
    case 'unsaved':
      return (
        <div className={n.result}>
          <p role="status" className={n.status}>✓ "{status.title}" opened — it could not be saved in this browser.</p>
          <p role="alert" className={n.error}>{status.message}</p>
          <Link to="/sheet" className={n.open}>Open sheet →</Link>
        </div>
      );
    case 'error':
      return <p role="alert" className={n.error}>{status.message}</p>;
    default:
      return null;
  }
}

/**
 * New sheet (spec 6.1): a song from Files, a saved sheet or library, the sample songs and the key preferences. A bottom
 * sheet on the phone, a popover under the New sheet button on the tablet. A song without a single usable part shows
 * Choose a part (spec 6.2) in place of the list.
 */
export default function NewSheet({ parts, phone, open, onClose, anchor, dropped }: Props) {
  const navigate = useNavigate();
  const [status, setStatus] = useState<Status>(IDLE);
  // The song whose part is being chosen, with the read it came from: Choose a part shows in place of the list, afresh
  // for each read.
  const [choosing, setChoosing] = useState<{ song: ParsedSong; read: number } | null>(null);
  const samplesId = useId();
  const keyId = useId();
  // One read at a time, from Files or a drop. Closing abandons the read under way: its result is dropped.
  const reading = useRef(false);
  const run = useRef(0);

  const close = () => {
    run.current++;
    reading.current = false;
    setStatus(IDLE);
    setChoosing(null);
    onClose();
  };

  /** Reads a song, a saved sheet or a library, and goes where it leads. */
  async function read(file: File) {
    if (reading.current) return;
    reading.current = true;
    const id = ++run.current;
    parts.setError(null);
    setStatus({ kind: 'reading', file: file.name });
    const outcome = await readImportFile(file);
    if (id !== run.current) return;
    reading.current = false;
    switch (outcome.kind) {
      case 'song':
        setStatus(IDLE);
        parts.acceptSong(outcome.song);
        parts.continueWith(outcome.song, { onChoose: () => setChoosing({ song: outcome.song, read: id }) });
        break;
      case 'sheet':
        close();
        navigate(`/sheet?id=${encodeURIComponent(outcome.entry.id)}`);
        break;
      case 'library':
        close();
        parts.bumpLibrary();
        navigate('/?view=all', { state: { libraryNote: outcome.message } satisfies ShowAllState });
        break;
      case 'unsaved':
        parts.openUnsaved(outcome.doc, file.name);
        setStatus(outcome);
        break;
      case 'error':
        setStatus(outcome);
        break;
    }
  }

  // A drop opens the New sheet with its file: read it once, when it arrives.
  useEffect(() => {
    if (open && dropped) void read(dropped);
  }, [open, dropped]);

  const body = choosing ? <ChoosePart key={choosing.read} song={choosing.song} onBack={() => setChoosing(null)} /> : (
    <div className={n.body}>
      <div className={n.group}>
        <FileRow label="Choose from Files" accept={ACCEPT_SONGS} onFile={read} />
        <FileRow label="Open a saved sheet or library" accept={ACCEPT_SHEETS} onFile={read} />
      </div>
      <StatusLine status={status} />
      {parts.error && <p role="alert" className={n.error}>{parts.error}</p>}
      <p className={n.notice}>
        <span>Nothing is uploaded. Only import songs you have the rights to.</span>{' '}
        <Link to="/terms" onClick={close}>Terms of Use</Link>
      </p>
      <div role="group" aria-labelledby={samplesId}>
        <h3 id={samplesId} className={n.label}>Sample songs</h3>
        <div className={n.group}>
          {TUNES.map(tune => (
            <button key={tune.file} type="button" className={n.row} onClick={() => parts.openTune(tune, false)}>
              <span className={n.grow}>{tune.title}</span>
              <span className={n.meta}>{tune.meta}</span>
            </button>
          ))}
        </div>
      </div>
      <div role="group" aria-labelledby={keyId}>
        <h3 id={keyId} className={n.label}>Key</h3>
        <div className={n.group}>
          <label className={n.row}>
            <input type="checkbox" checked={parts.prefs.easyRegister} onChange={e => parts.setPrefs({ easyRegister: e.target.checked })} />
            Easy register
          </label>
          <label className={n.row}>
            <input type="checkbox" checked={parts.prefs.fewAccidentals} onChange={e => parts.setPrefs({ fewAccidentals: e.target.checked })} />
            Few ♯ and ♭
          </label>
        </div>
      </div>
    </div>
  );

  return phone
    ? <BottomSheet title="New sheet" open={open} onClose={close}>{body}</BottomSheet>
    : <TouchPopover anchor={anchor} open={open} onClose={close} title="New sheet">{body}</TouchPopover>;
}
