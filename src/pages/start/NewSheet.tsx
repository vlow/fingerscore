import { useEffect, useId, useRef, useState, type ChangeEvent, type RefObject } from 'react';
import { Link, useNavigate } from 'react-router';
import { TUNES, type Tune } from '../../content/tunes';
import type { ParsedSong } from '../../import/types';
import { lazyModule, lazyView } from '../../shell/lazy';
import { routeIntent } from '../../shell/routes';
import { ACCEPT_SHEETS, ACCEPT_SONGS, readImportFile } from '../../ui/importFile';
import BottomSheet from '../../ui/touch/BottomSheet';
import type { SheetNav } from '../../ui/touch/SheetHead';
import TouchPopover from '../../ui/touch/TouchPopover';
import type { MakeAction } from './ChoosePart';
import type { ShowAllState } from './ShowAll';
import type { OpenOptions, StartParts } from './startParts';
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
  /** Opened by the home's Try a sample: the sample song is read as soon as the New sheet opens. */
  sample?: boolean;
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
function FileRow({ label, accept, onFile, inputRef }: {
  label: string;
  accept: string;
  onFile(file: File): void;
  inputRef?: RefObject<HTMLInputElement>;
}) {
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onFile(file);
  };
  return (
    <label className={n.row}>
      <input ref={inputRef} type="file" accept={accept} className={sr.srOnly} onChange={onChange} />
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
export default function NewSheet({ parts, phone, open, onClose, anchor, dropped, sample }: Props) {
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
    setAction(null);
    onClose();
  };

  /** Starts a read of `name`, unless one is under way; returns its number, or null. */
  function begin(name: string): number | null {
    if (reading.current) return null;
    reading.current = true;
    parts.setError(null);
    setStatus({ kind: 'reading', file: name });
    return ++run.current;
  }

  /** Ends read `id`; false when the New sheet was closed during it, and its result is to be dropped. */
  function end(id: number): boolean {
    if (id !== run.current) return false;
    reading.current = false;
    return true;
  }

  /** Choose a part for read `id`'s song, in place of the list. */
  const chooseFor = (id: number) => (song: ParsedSong) => {
    if (id === run.current) setChoosing({ song, read: id });
  };

  /** Reads a song, a saved sheet or a library, and goes where it leads. */
  async function read(file: File) {
    const id = begin(file.name);
    if (id === null) return;
    const outcome = await readImportFile(file);
    if (!end(id)) return;
    switch (outcome.kind) {
      case 'song':
        setStatus(IDLE);
        parts.acceptSong(outcome.song);
        parts.continueWith(outcome.song, { onChoose: chooseFor(id) });
        break;
      case 'sheet':
        close();
        navigate(`/sheet?id=${encodeURIComponent(outcome.entry.id)}`);
        break;
      case 'library':
        close();
        parts.bumpLibrary();
        navigate('/?view=all', { state: { fromHome: true, libraryNote: outcome.message } satisfies ShowAllState });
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

  /**
   * A song bundled under /demo, read like a file: one read at a time, "Reading…" while it loads. Its parts show in
   * Choose a part; an error shows in the sheet. Closing the sheet during the read drops its result.
   */
  async function readDemo(name: string, load: (opts: OpenOptions) => Promise<void>) {
    const id = begin(name);
    if (id === null) return;
    await load({ onChoose: chooseFor(id), wanted: () => id === run.current });
    if (end(id)) setStatus(IDLE);
  }

  const readSample = () => readDemo('the sample song', opts => parts.openSample(opts));
  const readTune = (tune: Tune) => readDemo(tune.title, opts => parts.openDemo(tune.file, opts));

  // Make, from Choose a part, for the header's right side.
  const [action, setAction] = useState<MakeAction | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  // Choose a part replaces the list: focus moves to the header's title, not to <body>.
  useEffect(() => {
    if (choosing) title.current?.focus();
  }, [choosing]);

  // Back from Choose a part: focus returns to the first file row.
  const backToList = useRef(false);
  const firstFile = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (choosing || !backToList.current) return;
    backToList.current = false;
    firstFile.current?.focus();
  }, [choosing]);
  const back = () => {
    backToList.current = true;
    setChoosing(null);
    setAction(null);
  };

  // A drop opens the New sheet with its file, Try a sample with the sample: read it once, when it arrives.
  useEffect(() => {
    if (open && dropped) void read(dropped);
  }, [open, dropped]);
  useEffect(() => {
    if (open && sample) void readSample();
  }, [open, sample]);

  const body = choosing ? <ChoosePart key={choosing.read} song={choosing.song} onAction={setAction} /> : (
    <div className={n.body}>
      <div className={n.group}>
        <FileRow label="Choose from Files" accept={ACCEPT_SONGS} onFile={read} inputRef={firstFile} />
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
            <button key={tune.file} type="button" className={n.row} onClick={() => void readTune(tune)}>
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

  // One header for both steps (design board "New sheet header", A): Cancel or ‹ Back on the left, Make on the right.
  const nav: SheetNav = choosing
    ? {
      left: <button type="button" className={n.navButton} onClick={back}>‹ Back</button>,
      right: action && (
        <button type="button" className={`${n.navButton} ${n.navAction}`} aria-label={action.name} disabled={action.disabled}
          {...routeIntent('/sheet')} onClick={action.make}>Make</button>
      ),
    }
    : { left: <button type="button" className={n.navButton} onClick={close}>Cancel</button> };
  const sheet = { title: choosing ? 'Choose a part' : 'New sheet', open, onClose: close, nav, closeLabel: 'Close New sheet', titleRef: title };
  return phone
    ? <BottomSheet {...sheet}>{body}</BottomSheet>
    : <TouchPopover anchor={anchor} {...sheet}>{body}</TouchPopover>;
}
