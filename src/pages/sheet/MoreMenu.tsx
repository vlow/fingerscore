import { useMemo } from 'react';
import { Link } from 'react-router';
import { fileName, serializeFile } from '../../domain/persistence';
import { SiteLinks } from '../../shell/frame/shared';
import ThemeMenu from '../../shell/ThemeMenu';
import { showToast } from '../../shell/Toast';
import type { SheetParts } from './sheetParts';
import s from './sheetMenus.module.css';

const UNSAVED = { new: 'Not saved yet', dirty: 'Unsaved changes' } as const;

/**
 * The sheet's More items (design 6.1): save state, share and download, PDF and print, the imported file, what was
 * detected in it, delete, the theme and the site links. With `settings` (the tablet) also the instrument and Show on
 * sheet, which the phone has in its Key sheet. `onClose` closes the sheet or popover around it, before an action that
 * leaves the page (print) or moves it (delete).
 */
export default function MoreMenu({ parts, onClose, settings = false }: { parts: SheetParts; onClose(): void; settings?: boolean }) {
  const { doc, file } = parts;
  const sheetFile = useMemo(() => new File([serializeFile(doc)], fileName(doc.title), { type: 'application/json' }), [doc]);
  // Only where the browser can share files (Web Share API level 2); Download works everywhere.
  const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [sheetFile] });
  const share = () => {
    navigator.share({ files: [sheetFile], title: doc.title }).catch((e: unknown) => {
      // Cancelling the share sheet rejects with an AbortError: nothing to report.
      if ((e as { name?: unknown } | null)?.name !== 'AbortError') showToast({ message: 'Could not share this sheet.' });
    });
  };
  const closing = (run: () => void) => () => { onClose(); run(); };
  const { libraryId } = file;

  return (
    <>
      {parts.saveError && <p role="alert" className={s.error}>{parts.saveError}</p>}
      {file.fileError && <p role="alert" className={s.error}>{file.fileError}</p>}
      <ul className={s.list}>
        <li>
          {file.status === 'saved' ? (
            <p className={s.row}><span className={s.grow}>Saved</span><span className={s.tick} aria-hidden="true">✓</span></p>
          ) : (
            <button type="button" className={s.row} onClick={file.save}>
              <span className={s.grow}>Save</span><span className={s.meta}>{UNSAVED[file.status]}</span>
            </button>
          )}
        </li>
        {canShare && <li><button type="button" className={s.row} onClick={share}>Share…</button></li>}
        <li><button type="button" className={s.row} onClick={file.download}>Download</button></li>
        <li>
          <button type="button" className={s.row} disabled={file.pdfBusy} onClick={() => void file.downloadPdf()}>Save as PDF</button>
        </li>
        <li><button type="button" className={s.row} onClick={closing(file.print)}>Print</button></li>
      </ul>

      {settings && (
        <>
          <section className={`${s.section} ${s.field}`}>
            <label htmlFor="inst" className={s.sectionTitle}>Fingerings for</label>
            <div className={s.card}>{parts.cards.instrument}</div>
          </section>
          <section className={s.section} aria-labelledby="more-show">
            <h3 id="more-show" className={s.sectionTitle}>Show on sheet</h3>
            <div className={s.card}>{parts.cards.show}</div>
          </section>
        </>
      )}

      {parts.changeTrack && (
        <ul className={s.list}>
          <li className={s.row}>
            <span className={s.grow}>{doc.source.file}</span>
            <Link to="/tracks" className={s.link}>Change track</Link>
          </li>
        </ul>
      )}

      <section className={s.section} aria-labelledby="more-detected">
        <h3 id="more-detected" className={s.sectionTitle}>Detected in file</h3>
        <div className={s.card}>{parts.cards.detected}</div>
      </section>

      {libraryId !== null && (
        <ul className={s.list}>
          <li>
            <button type="button" className={`${s.row} ${s.danger}`} onClick={closing(() => file.deleteSaved(libraryId))}>Delete sheet</button>
          </li>
        </ul>
      )}

      <div className={s.end}>
        <ThemeMenu placement="above" />
        <SiteLinks onNavigate={onClose} />
      </div>
    </>
  );
}
