import { Link, useNavigate } from 'react-router';
import type { Doc } from '../../domain/types';
import { sheetPdfModule } from '../../pdf/request';
import { intentProps } from '../../shell/lazy';
import FileMenu from '../../ui/FileMenu';
import { FingeringButton } from '../../ui/fingering/useFingeringPanel';
import PageBar from '../../ui/PageBar';
import SaveControls from '../../ui/SaveControls';
import Steps from '../../ui/Steps';
import Transport from '../../ui/Transport';
import { UndoRedo } from '../../ui/UndoRedo';
import Card from './Card';
import type { SheetParts } from './sheetParts';
import s from '../SheetPage.module.css';

/** Sources that went through the import steps; a sheet opened from a file or the library did not. */
const IMPORTED: Doc['source']['format'][] = ['MIDI', 'MusicXML', 'MuseScore', 'ABC', 'sample'];

/** The desktop sheet page: the page bar, the side cards, the paper and the panels beside it. */
export default function DesktopSheet({ parts }: { parts: SheetParts }) {
  const { doc, derived, file, listen } = parts;
  const navigate = useNavigate();

  return (
    <div className={s.page}>
      {parts.playMode}
      <div data-print-hide="">
        <PageBar
          left={
            IMPORTED.includes(doc.source.format) ? (
              <>
                <Steps current="sheet" />
                <div className={s.chip}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--c-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
                  </svg>
                  <span className={s.chipFile}>{doc.source.file}</span>
                  <span className={s.chipMeta}>
                    {`${doc.source.format} · track ${doc.source.track} of ${doc.source.trackCount} · ${derived.counts.notes} notes`}
                  </span>
                  {parts.changeTrack && <Link to="/tracks" className={s.chipLink}>Change track</Link>}
                </div>
              </>
            ) : (
              <div className={s.chip}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--c-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" />
                </svg>
                <span className={s.chipSaved}>
                  {doc.source.format === 'file'
                    ? `${doc.source.file} · fingerscore sheet · ${derived.counts.notes} notes`
                    : `${doc.title.trim() || 'Untitled sheet'} · saved in this browser · ${derived.counts.notes} notes`}
                </span>
              </div>
            )
          }
          right={
            <div className={s.barRight}>
              <UndoRedo canUndo={parts.undo.can} canRedo={parts.redo.can} onUndo={parts.undo.run} onRedo={parts.redo.run}
                onFocusLost={parts.focusSheet} />
              <FingeringButton open={parts.fingering.open} onToggle={parts.fingering.toggle} />
              {parts.keys.button}
              <SaveControls status={file.status} error={parts.saveError} onSave={file.save} />
              <FileMenu entries={file.entries} currentId={file.libraryId} onPdf={() => void file.downloadPdf()} pdfIntent={intentProps(sheetPdfModule)} pdfBusy={file.pdfBusy} onPrint={file.print} onDownload={file.download}
                onOpenFile={f => void file.openFile(f)} onNew={() => navigate('/')} onOpen={file.openSaved} onDelete={file.deleteSaved}
                onOpenMenu={() => file.setLibraryChanged(n => n + 1)} />
            </div>
          }
        />
        {file.fileError && <p role="alert" className={s.fileError}>{file.fileError}</p>}
      </div>

      <div className={s.row}>
        <div className={s.body}>
          <aside className={s.side} data-print-hide="">
            <Card heading={<h2 id="detected-h" className={s.cardTitle}>Detected in file</h2>} labelledBy="detected-h">
              {parts.cards.detected}
            </Card>

            <Card heading={<label htmlFor="inst" className={`${s.cardTitle} ${s.cardLabel}`}>Fingerings for</label>}>
              {parts.cards.instrument}
            </Card>

            <Card heading={<h2 id="key-h" className={s.cardTitle}>Key &amp; transposition</h2>} labelledBy="key-h"
              badge={derived.isSuggested && <span className={s.badge}>Suggested</span>}>
              {parts.cards.key}
            </Card>

            <Card heading={<h2 id="range-h" className={s.cardTitle}>Range check</h2>} labelledBy="range-h">
              {parts.cards.range}
            </Card>

            <Card heading={<h2 id="text-h" className={s.cardTitle}>Lyrics &amp; chords</h2>} labelledBy="text-h">
              {parts.cards.text}
            </Card>

            <Card heading={<h2 id="show-h" className={s.cardTitle}>Show on sheet</h2>} labelledBy="show-h">
              {parts.cards.show}
            </Card>
          </aside>

          <div className={s.main}>
            <div data-print-hide="" className={s.banners}>
              {parts.banners}
            </div>
            {/* The handler catches keys that bubble up from the controls inside; the div itself is not a control. */}
            <div role="presentation" className={s.toolbar} data-print-hide="" onKeyDown={parts.onToolbarKey}>
              {parts.modeSwitch}
              <div className={s.toolbarEnd}>
                {parts.alerts}
                <Transport playing={listen.playing} fromSelected={listen.fromSelected} tempo={doc.tempo} onToggle={listen.toggle} onTempo={listen.setTempo}
                  onPlayMode={parts.enterPlayMode} playModeIntent={parts.playModeButton.intent} playModeRef={parts.playModeButton.ref} />
              </div>
            </div>
            {parts.jumpNotice}
            {parts.paper}
          </div>
        </div>
        {parts.keys.panel}
        {parts.fingeringPanel('panel')}
      </div>
    </div>
  );
}
