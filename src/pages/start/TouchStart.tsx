import { useEffect, useId, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { TUNES } from '../../content/tunes';
import { inst } from '../../domain/instruments';
import { useFormFactor } from '../../shell/formFactor';
import { takeArrival } from '../../shell/landing';
import { lazyModule, lazyView } from '../../shell/lazy';
import { useSidebar } from '../../shell/frame/sidebar';
import InstrumentSelect from '../../ui/InstrumentSelect';
import { BARS, useLibrary } from '../../ui/library/useLibrary';
import SwipeRow from '../../ui/touch/SwipeRow';
import { InstrumentMenu, TitleMenu } from '../../ui/touch/TabletPage';
import { Icon, SIDEBAR } from '../sheet/sheetIcons';
import MiniStaff from './MiniStaff';
import NewSheet from './NewSheet';
import SheetList from './SheetList';
import type { ShowAllState } from './ShowAll';
import type { StartParts } from './startParts';
import sr from '../../styles/srOnly.module.css';
import p from '../../ui/touch/TabletPage.module.css';
import t from './TouchStart.module.css';

/**
 * The New sheet's state: whether it is open, a song dropped on the tablet's drop line for it to import, and whether Try a
 * sample opened it to read the sample.
 */
interface NewSheetState { open: boolean; file: File | null; sample?: boolean }

/** Show all is a chunk of its own: the home's first load does not carry it. */
export const showAllModule = lazyModule(() => import('./ShowAll').then(m => m.default));
const ShowAll = lazyView(showAllModule, { fallback: <p role="status" className={t.loading}>Loading…</p> });

/** Cards on the tablet in landscape: one row of three. Portrait has two rows of two. */
const LANDSCAPE_CARDS = 3;

/** The instrument select for `InstrumentMenu`: the system's menu over the name, its label for screen readers. */
function instrumentMenu(parts: StartParts, id: string) {
  return (selectClass: string) => (
    <InstrumentSelect id={id} value={parts.instId} onChange={parts.setInstrument} selectClass={selectClass} labelClass={sr.srOnly} />
  );
}

const Alert = ({ text }: { text: string | null }) => (text ? <p role="alert" className={t.alert}>{text}</p> : null);

/** "Your sheets" with Show all, over the list (rows or cards). */
function YourSheets({ children }: { children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={t.sheets}>
      <div className={t.head}>
        <h2 id={headingId} className={t.label}>Your sheets</h2>
        <Link to="/?view=all" state={{ fromHome: true } satisfies ShowAllState} className={t.showAll}>Show all</Link>
      </div>
      {children}
    </section>
  );
}

/**
 * With no sheet yet, in place of Your sheets: Import a song and Try a sample. Both open the New sheet; Try a sample reads
 * the sample there, so its parts show in Choose a part.
 */
const FirstSteps = ({ newSheet, onImport, onSample }: { newSheet: NewSheetState; onImport(): void; onSample(): void }) => (
  <div className={t.firstSteps}>
    <button type="button" className={t.primary} aria-haspopup="dialog" aria-expanded={newSheet.open && !newSheet.sample} onClick={onImport}>
      Import a song
    </button>
    <button type="button" className={t.secondary} aria-haspopup="dialog" aria-expanded={newSheet.open && !!newSheet.sample} onClick={onSample}>
      Try a sample
    </button>
  </div>
);

/** "Start with a tune": the bundled tunes as cards in a row that swipes; a tap opens one. A card's name is its text. */
const Tunes = ({ parts, phone }: { parts: StartParts; phone: boolean }) => (
  <SwipeRow label="Start with a tune" heading bleed={phone} current={null}>
    {TUNES.map(tune => (
      <button key={tune.file} type="button" className={t.tune} onClick={() => parts.openTune(tune, false)}>
        <span className={t.tuneTitle}>{tune.title}</span>{' '}
        <span className={t.meta}>{tune.meta}</span>
        <MiniStaff steps={tune.incipit} />
      </button>
    ))}
  </SwipeRow>
);

interface Props { parts: StartParts; phone: boolean }

/** The Sheets home on a phone or a tablet; at "/?view=all", Show all (spec 7). */
export default function TouchStart(props: Props) {
  const [params] = useSearchParams();
  return params.get('view') === 'all' ? <ShowAll {...props} /> : <Home {...props} />;
}

/**
 * The Sheets home on a phone or a tablet (spec 5): the instrument, the newest sheets, New sheet, and the tunes. With no
 * sheet yet, Import a song and Try a sample take the sheets' place.
 */
function Home({ parts, phone }: Props) {
  const formFactor = useFormFactor();
  const sidebar = useSidebar();
  const menuId = useId();
  const [newSheet, setNewSheet] = useState<NewSheetState>({ open: false, file: null });
  const lib = useLibrary({ version: parts.libraryVersion, view: 'strip' });
  const newSheetButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // Arrived from the landing page: focus starts at the top of the home, not on <body>.
  useEffect(() => { if (takeArrival()) heading.current?.focus(); }, []);
  const openNewSheet = () => setNewSheet({ open: true, file: null });
  const newSheetDialog = (
    <NewSheet parts={parts} phone={phone} open={newSheet.open} onClose={() => setNewSheet({ open: false, file: null })}
      anchor={newSheetButton} dropped={newSheet.file} sample={newSheet.sample} />
  );
  const menu = instrumentMenu(parts, menuId);
  const instName = inst(parts.instId).name;
  const has = lib.entries.length > 0;
  const missing = parts.missingSheet ? 'That sheet is no longer saved in this browser.' : null;
  // While the New sheet is open it shows the error itself; the page behind is not inert, so it must not say it twice.
  const pageError = newSheet.open ? null : parts.error;
  const shown = lib.shown.slice(0, formFactor === 'tabletLandscape' ? LANDSCAPE_CARDS : BARS);

  const sheets = has
    ? <YourSheets><SheetList entries={shown} now={lib.now} phone={phone} /></YourSheets>
    : <FirstSteps newSheet={newSheet} onImport={openNewSheet} onSample={() => setNewSheet({ open: true, file: null, sample: true })} />;

  if (phone) {
    return (
      <div className={t.page}>
        {/* The frame shows "Sheets" large: the heading stays for screen readers only. */}
        <h1 ref={heading} tabIndex={-1} className={sr.srOnly}>Sheets</h1>
        <div className={t.iPlay}>
          <span className={t.iPlayLabel}>I play</span>
          <InstrumentMenu name={instName} menu={menu} large />
        </div>
        <Alert text={missing} />
        {sheets}
        {has && (
          <button type="button" className={t.newSheet} aria-haspopup="dialog" aria-expanded={newSheet.open} onClick={openNewSheet}>
            + New sheet
          </button>
        )}
        <Alert text={pageError} />
        <Tunes parts={parts} phone />
        {newSheetDialog}
      </div>
    );
  }

  // The drop line takes a song from Files in Split View; the New sheet imports it.
  const allowDrop = (e: DragEvent) => e.preventDefault();
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) setNewSheet({ open: true, file });
  };

  return (
    <div className={p.page}>
      <h1 ref={heading} tabIndex={-1} className={sr.srOnly}>Sheets</h1>
      <header className={p.top}>
        <div role="group" aria-label="Sheets tools" className={p.toolbar}>
          <button type="button" className={p.icon} aria-label="Sidebar" aria-expanded={sidebar.open} onClick={sidebar.toggle}>
            <Icon d={SIDEBAR} size={22} />
          </button>
          <TitleMenu title="Sheets" name={instName} menu={menu} />
          <button ref={newSheetButton} type="button" className={p.filledTool} aria-haspopup="dialog" aria-expanded={newSheet.open} onClick={openNewSheet}>
            + New sheet
          </button>
        </div>
      </header>
      <div className={`${p.column} ${t.column}`}>
        <Alert text={missing} />
        {sheets}
        <div className={t.drop} onDragEnter={allowDrop} onDragOver={allowDrop} onDrop={onDrop}>
          Drop a song here, or drag one in from Files in Split View
        </div>
        <Alert text={pageError} />
        <Tunes parts={parts} phone={false} />
      </div>
      {newSheetDialog}
    </div>
  );
}
