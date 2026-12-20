import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { derive, headOf } from '../domain/derive';
import { locate } from '../domain/edit';
import { hasSatellites } from '../domain/fingerings';
import { FAMILIES, familyMembers } from '../domain/instruments';
import { jumpProblems } from '../domain/jumps';
import { keySignature, spell } from '../domain/keys';
import { sheetLines } from '../domain/playMode';
import type { Doc } from '../domain/types';
import { usableTracks } from '../import/melody';
import { Paper } from '../render/Paper';
import { layoutSheet } from '../render/sheetLayout';
import type { LineFormat } from '../render/layout';
import { canRedo, canUndo, useApp } from '../state/store';
import Banners from '../ui/Banners';
import JumpNotice from '../ui/JumpNotice';
import { KeysButton, KeysPanel, type KeysPanelVariant } from '../ui/KeysPanel';
import KeyBridge from '../ui/KeyBridge';
import { isTouchLayout, useFormFactor, type FormFactor } from '../shell/formFactor';
import { useHasKeyboard } from '../ui/useHasKeyboard';
import { intentProps, lazyModule, lazyView } from '../shell/lazy';
import { showToast } from '../shell/Toast';
import { ModeSwitch } from '../ui/ModeSwitch';
import RangeMeter from '../ui/RangeMeter';
import PaperChoice from '../ui/PaperChoice';
import ShowToggles from '../ui/ShowToggles';
import { TempoField } from '../ui/Transport';
import { isApple } from '../ui/shortcuts';
import { useSheetShortcuts } from '../ui/useSheetShortcuts';
import DesktopSheet from './sheet/DesktopSheet';
import { usePaperFit, useReadingPosition } from './sheet/usePaperFit';
import type { SheetParts } from './sheet/sheetParts';
import Toggle from './sheet/Toggle';
import { useAltFingering } from './sheet/useAltFingering';
import { ALT_LOAD_FAILED } from './sheet/useAltPopoverLoad';
import { preloadPanel, useEditPanelSlot } from './sheet/useEditPanelSlot';
import { useFileActions } from './sheet/useFileActions';
import HoldView from './sheet/HoldView';
import { usePrinting } from './sheet/usePrinting';
import { paperDescription } from './sheet/paperDescription';
import { usePlayback } from './sheet/usePlayback';
import type { PlayContent } from '../ui/PlayMode';
import { PLAY_MODE_LOAD_FAILED, playModeModule } from '../ui/usePlayModeLoad';
import { usePlayModeEntry } from '../ui/usePlayModeEntry';
import { useSelection } from './sheet/useSelection';
import { useKeysPanel } from './sheet/useKeysPanel';
import { FINGERING_LOAD_FAILED, useFingeringKey, useFingeringPanel } from '../ui/fingering/useFingeringPanel';
import { useSheetKeys } from './sheet/useSheetKeys';
import type { FingeringVariant } from '../ui/fingering/panelVariant';
import '../styles/print.css';
import s from './SheetPage.module.css';

// The bulk card loads on demand; the side column shows nothing in its place until it has arrived, and a reload
// notice when it cannot arrive.
const BulkCard = lazyView(lazyModule(() => import('../ui/BulkCard').then(m => m.default)), { compact: true });

// The phone sheet is its own chunk: the desktop never downloads it.
export const phoneSheetModule = lazyModule(() => import('./sheet/PhoneSheet').then(m => m.default));
const PhoneSheet = lazyView(phoneSheetModule);
// So is the tablet's.
export const tabletSheetModule = lazyModule(() => import('./sheet/TabletSheet').then(m => m.default));
const TabletSheet = lazyView(tabletSheetModule);

/** Where the shortcuts panel shows: docked beside the desktop sheet, in the phone's Keys sheet, in the tablet's inspector place. */
const KEYS_PANEL: Record<FormFactor, KeysPanelVariant> = { desktop: 'panel', phone: 'sheet', tabletPortrait: 'inspector', tabletLandscape: 'inspector' };

const SIMPLIFIED = 'Rhythm simplified: notes shorter than a sixteenth and tuplets other than triplets were rounded.';
const SHEET_LABEL = 'Sheet music. Arrow keys select a note, Enter listens from it.';

export default function SheetPage() {
  const doc = useApp(st => st.doc);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const id = params.get('id');

  const play = params.get('mode') === 'play';

  // /sheet?id=… opens a saved sheet, then drops the query; an unknown id goes to the start page.
  // &mode=play (▶ Play in the library) opens the sheet in Play mode.
  useEffect(() => {
    if (id === null) return;
    if (useApp.getState().openEntry(id)) navigate('/sheet', { replace: true, state: play ? { playMode: true } : null });
    else navigate('/', { replace: true, state: { missingSheet: true } });
  }, [id, play, navigate]);

  if (id !== null) return null;
  if (!doc) return <Navigate to="/" replace />;
  return <Sheet doc={doc} />;
}

function Sheet({ doc }: { doc: Doc }) {
  const song = useApp(st => st.song);
  const prefs = useApp(st => st.prefs);
  const setInstrument = useApp(st => st.setInstrument);
  const setShift = useApp(st => st.setShift);
  const suggestedDismissed = useApp(st => st.suggestedDismissedGen === st.sheetGen);
  const dismissSuggested = useApp(st => st.dismissSuggested);
  const patchDoc = useApp(st => st.patchDoc);
  const resetFingerings = useApp(st => st.resetFingerings);
  const setFingering = useApp(st => st.setFingering);
  const undoable = useApp(canUndo);
  const redoable = useApp(canRedo);
  const saveError = useApp(st => st.saveError);
  const navigate = useNavigate();

  const derived = useMemo(() => derive(doc, prefs), [doc, prefs]);
  const problems = useMemo(() => jumpProblems(doc), [doc]);
  const i = derived.inst;

  const {
    mode, selection, setSelection, selectedId, fieldFocus, focusField, announcement, setAnnouncement, paperRef, firstBar,
    select, applyNoteEdit, changeMode, stops,
  } = useSelection(doc, derived);
  // Lyrics and Chords mode stack their band although the sheet draws nothing in it (somewhere to type); print never does.
  const printing = usePrinting();
  const force = useMemo(() => ({ lyrics: mode === 'lyrics' && !printing, chords: mode === 'chords' && !printing }), [mode, printing]);
  // Touch layouts fit the paper to the screen's width (design 5); the desktop keeps today's 940 px paper.
  const formFactor = useFormFactor();
  const phone = formFactor === 'phone';
  const touch = isTouchLayout(formFactor);
  // The phone has no Edit (design 6.4): a window narrowed to a phone's width in Edit leaves it.
  useEffect(() => { if (phone && mode !== 'view') changeMode('view', false); }, [phone, mode, changeMode]);
  // The paper's box arrives with the frame, which may load after this page: its ref says when it is there. Print
  // always lays out the desktop sheet.
  const [paperMounted, setPaperMounted] = useState(false);
  const paperBox = useCallback((el: HTMLDivElement | null) => { paperRef.current = el; setPaperMounted(el !== null); }, [paperRef]);
  const fitted = touch && paperMounted && !printing;
  const fit = usePaperFit(paperRef, fitted);
  const layout = useMemo(() => layoutSheet(doc, derived, force, fit.format), [doc, derived, force, fit.format]);
  useReadingPosition(paperRef, layout, fit.zoom, fitted);
  // Play mode asks for the sheet in its own line format (design 7); in the page's format it shows the page's layout.
  // Touch layouts show the touch paper there too.
  const playContent = useCallback((format: LineFormat): PlayContent => {
    const shown = format === layout.format ? layout : layoutSheet(doc, derived, force, format);
    return {
      node: <Paper doc={doc} derived={derived} layout={shown} playingId={null} readOnly touch={touch} />,
      lines: sheetLines(doc, shown.systems, shown.systemHeight),
      layout: shown,
    };
  }, [doc, derived, force, layout, touch]);
  const { playerRef, playing, playingId, playError, togglePlay, stopPlay } = usePlayback(doc, selectedId);
  // The popover's "Show on instrument" opens the Fingering panel, which is set up further down.
  const showOnInstrument = useRef<(id: string) => void>(() => {});
  const { openAlt, closeAlt, renderUnderChart, altLoadFailed } = useAltFingering(doc, firstBar, i.kind, layout.format.systemWidth, id => showOnInstrument.current(id));
  const { onSheetKey, onToolbarKey } = useSheetKeys({
    doc, derived, mode, selectedId, openAlt, stops, paperRef, select, applyNoteEdit, togglePlay,
  });

  const file = useFileActions(doc, playerRef, setAnnouncement);
  const { libraryId, save } = file;

  // Undo and redo leave the selection alone unless its event is gone from the document they bring back.
  function travel(step: 'undo' | 'redo') {
    const st = useApp.getState();
    if (step === 'undo' ? !canUndo(st) : !canRedo(st)) return;
    st[step]();
    // The same word twice in a row would leave the live region unchanged, and a screen reader
    // would stay silent on the second press: a zero-width space makes the repeat a new text.
    const word = step === 'undo' ? 'Undone' : 'Redone';
    setAnnouncement(prev => (prev === word ? `${word}\u200B` : word));
    const now = useApp.getState().doc;
    if (selection !== null && (!now || locate(now, selection) === null)) setSelection(null);
  }

  // Play mode (SPEC §11a) covers the page: no audio, no edit mode, no selection, and nothing that changes the document.
  // Its code loads on first use; until it has arrived the sheet stays as it is, and a failed load shows a notice.
  // Play mode is a history entry of its own, so the browser's Back returns to the sheet. A sheet opened with ▶ Play
  // starts there: its entry loses that request, and Play mode pushes its own on top.
  const location = useLocation();
  const startsInPlayMode = (location.state as { playMode?: boolean } | null)?.playMode === true;
  const descriptionId = useId();
  const playModeButton = useRef<HTMLButtonElement>(null);
  const { PlayMode, performing, failed: playModeFailed, enter: enterPlayMode, exit: exitPlayMode } = usePlayModeEntry(() => {
    stopPlay();
    closeAlt(false);
    fingering.close();
    changeMode('view', false);
    select(null);
  });
  // Once: a second run (React's strict mode runs effects twice) would push a second entry.
  const startedInPlayMode = useRef(false);
  useEffect(() => {
    if (!startsInPlayMode || startedInPlayMode.current) return;
    startedInPlayMode.current = true;
    navigate(location.pathname, { replace: true, state: null });
    enterPlayMode();
  }, [startsInPlayMode, location.pathname, navigate, enterPlayMode]);
  const wasPerforming = useRef(false);
  useEffect(() => {
    if (wasPerforming.current && !performing) playModeButton.current?.focus();
    wasPerforming.current = performing;
  }, [performing]);

  const hasKeyboard = useHasKeyboard();
  const apple = useMemo(isApple, []);
  const keys = useKeysPanel({ mode, performing, paperRef, remember: !phone });

  // The Fingering panel (design 4.3) shares the shortcuts panel's place: opening one closes the other. It shows the
  // selected note, and keeps its last note while nothing, or a tied continuation, is selected.
  const fingering = useFingeringPanel();
  const [fingeringId, setFingeringId] = useState<string | null>(null);
  const openFingering = (id: string) => {
    if (selectedId !== id) select(id);
    setFingeringId(id);
    keys.hide();
    fingering.show();
  };
  showOnInstrument.current = openFingering;
  // A tap on the paper in a touch layout (design 5): in View mode it opens the note's fingering, a tied continuation
  // its tied note's. A tap on the selected note again reports null and unselects it, as a click does on the desktop.
  const tapNote = (id: string | null) => {
    if (mode !== 'view' || id === null) { select(id); return; }
    openFingering(headOf(derived.events, id));
  };
  // A pick in the Note sheet or the inspector says so, with Undo (design 6.1); the desktop panel has the page bar's Undo.
  const pickFingering = (variant: FingeringVariant, id: string, option: number | null) => {
    const before = useApp.getState().doc;
    setFingering(id, option);
    if (variant === 'panel' || useApp.getState().doc === before) return;
    showToast({ message: 'Fingering changed', action: { label: 'Undo', run: () => travel('undo') } });
  };
  const closeFingering = () => {
    fingering.close();
    paperRef.current?.focus();
  };
  // The Fingering button and I: the panel opens on the selected note, else on its last note, else on the first note.
  const toggleFingering = () => {
    if (fingering.wanted) { fingering.close(); return; }
    const selected = selectedId === null ? undefined : derived.byId[selectedId];
    const id = (selected && !selected.tiedFrom ? selected.id : null) ?? fingeringId ?? derived.events.find(e => !e.rest && !e.tiedFrom)?.id;
    if (id === undefined) return;
    setFingeringId(id);
    keys.hide();
    fingering.show();
  };
  useFingeringKey(!performing, toggleFingering);
  useEffect(() => {
    const ev = selectedId === null ? undefined : derived.byId[selectedId];
    if (ev && !ev.tiedFrom) setFingeringId(ev.id);
  }, [selectedId, derived]);
  const { close: hideFingering } = fingering;
  useEffect(() => { if (keys.open) hideFingering(); }, [keys.open, hideFingering]);
  const panelNotes = useMemo(() => derived.events.filter(e => !e.tiedFrom).map(e => ({
    id: e.id, written: e.written, name: e.spelled.name, rest: e.rest, bar: e.bar + firstBar, options: e.options, chosen: e.chosen, auto: e.auto,
  })), [derived, firstBar]);

  useSheetShortcuts({
    onSave: () => { if (!performing) save(); },
    onUndo: () => { if (!performing) travel('undo'); },
    onRedo: () => { if (!performing) travel('redo'); },
  });

  const applyTextEdit = (next: Doc | null, coalesceKey?: string) => { useApp.getState().applyEdit(next, coalesceKey); };
  const setTempo = (tempo: number) => patchDoc({ tempo }, 'tempo');

  const { renderUnderSystem, focusSheet } = useEditPanelSlot({
    doc, derived, layout, mode, selectedId, fieldFocus, paperRef, zoom: fitted ? fit.zoom : 1, select, focusField, applyNoteEdit, applyTextEdit,
  });

  const sounding = doc.score.flatMap(b => b.ev).filter(e => !e.r).map(e => e.m);
  const origSig = keySignature(doc.originalTonicPc, doc.originalMode);
  const origRange = sounding.length
    ? `${spell(Math.min(...sounding), origSig).name} – ${spell(Math.max(...sounding), origSig).name}` : '—';
  const changeTrack = song !== null && usableTracks(song).length > 1;
  const { withAlternates, overridden } = derived.counts;

  const parts: SheetParts = {
    doc, derived, layout,
    paper: (
      <>
        {/* Outside the group it describes: a description inside its own element is read twice. */}
        <p id={descriptionId} className={s.srOnly}>{paperDescription(doc, derived)}</p>
        {/* Focusable on purpose: a scrolling area must be reachable by keyboard, and the sheet keys act from here. */}
        <div ref={paperBox} className={s.paperScroll} data-print-paper="" tabIndex={0} role="group" aria-label={SHEET_LABEL} // NOSONAR typescript:S6845
          aria-describedby={descriptionId} onKeyDown={onSheetKey}>
          <HoldView paper={paperRef} systemHeight={layout.systemHeight} selectedId={selectedId} />
          <p role="status" className={s.srOnly} aria-live="polite">{announcement}</p>
          <Paper doc={doc} derived={derived} layout={layout} playingId={playingId}
            selectedId={selectedId} onSelect={touch ? tapNote : id => select(id)} onChartClick={mode === 'view' && !touch ? openFingering : undefined}
            onTitle={title => patchDoc({ title }, 'title')} onSubtitle={subtitle => patchDoc({ subtitle }, 'subtitle')}
            renderUnderChart={touch ? undefined : renderUnderChart} touch={fitted} zoom={fitted ? fit.zoom : undefined}
            progressive={fitted} forceShow={force} renderUnderSystem={renderUnderSystem} />
        </div>
      </>
    ),
    cards: {
      detected: (
        <>
          <dl className={s.facts}>
            <div><dt>Key (concert)</dt><dd>{derived.originalKey}</dd></div>
            <div><dt>Range</dt><dd>{origRange}</dd></div>
            <div><dt>Time</dt><dd>{doc.timeSig[0]}/{doc.timeSig[1]}</dd></div>
            <div><dt>Tempo</dt><dd>♩ = {doc.tempo}</dd></div>
            <div><dt>Track</dt><dd>{doc.source.track}</dd></div>
          </dl>
          {doc.source.simplified && <p className={s.notice}>{SIMPLIFIED}</p>}
        </>
      ),
      instrument: (
        <>
          <select id="inst" className={s.select} value={doc.inst} onChange={e => setInstrument(e.target.value as Doc['inst'])}>
            {FAMILIES.map(f => (
              <optgroup key={f} label={f}>
                {familyMembers(f).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </optgroup>
            ))}
          </select>
          {hasSatellites(i.kind) && (
            <Toggle label="Fingering chart style" value={doc.chartStyle} onPick={v => patchDoc({ chartStyle: v })}
              options={[{ value: 'compact', name: 'Compact', sub: 'only keys in use' }, { value: 'full', name: 'Full key map', sub: 'every key, ghosted' }]} />
          )}
          {i.kind === 'rec' && (
            <Toggle label="Recorder fingering system" value={doc.recorderSystem} onPick={v => patchDoc({ recorderSystem: v })}
              options={[{ value: 'baroque', name: 'Baroque fingering' }, { value: 'german', name: 'German fingering' }]} />
          )}
          {withAlternates > 0 && doc.show.fingerings && (
            <div className={s.alts}>
              <span>
                {withAlternates} {withAlternates === 1 ? 'note has' : 'notes have'} alternate fingerings · {overridden} changed by you
              </span>
              {overridden > 0 && (
                <button type="button" className={s.small} onClick={() => { closeAlt(false); resetFingerings(); }}>Reset all to auto</button>
              )}
            </div>
          )}
        </>
      ),
      key: <KeyBridge doc={doc} derived={derived} onShift={setShift} />,
      range: <RangeMeter derived={derived} />,
      text: <BulkCard doc={doc} selectedId={selectedId} onEdit={applyTextEdit} />,
      show: (
        <>
          <ShowToggles show={doc.show} onChange={show => patchDoc({ show })} />
          <PaperChoice variant="card" />
        </>
      ),
    },
    listen: {
      playing, fromSelected: selectedId !== null, toggle: togglePlay,
      tempo: <TempoField tempo={doc.tempo} onTempo={setTempo} />, setTempo,
    },
    enterPlayMode,
    playModeButton: { ref: playModeButton, intent: intentProps(playModeModule) },
    playMode: performing && PlayMode && (
      <PlayMode tempo={doc.tempo} timeSig={doc.timeSig} sig={derived.sig} sheetId={libraryId} onExit={exitPlayMode}>
        {playContent}
      </PlayMode>
    ),
    undo: { can: undoable, run: () => travel('undo') },
    redo: { can: redoable, run: () => travel('redo') },
    focusSheet,
    file,
    saveError,
    changeTrack,
    banners: (
      <Banners doc={doc} derived={derived} onShift={setShift}
        suggestedDismissed={suggestedDismissed} onDismissSuggested={dismissSuggested} />
    ),
    jumpNotice: !performing && <JumpNotice problems={problems} dropped={doc.source.dropped ?? []} />,
    alerts: (
      <>
        {playError && <p role="alert" className={s.playError}>Playback is not available in this browser.</p>}
        {playModeFailed && <p role="alert" className={s.playError}>{PLAY_MODE_LOAD_FAILED}</p>}
        {altLoadFailed && <p role="alert" className={s.playError}>{ALT_LOAD_FAILED}</p>}
        {fingering.failed && <p role="alert" className={s.playError}>{FINGERING_LOAD_FAILED}</p>}
      </>
    ),
    selectedId,
    select,
    fingering: { open: fingering.wanted, noteId: fingeringId, show: openFingering, toggle: toggleFingering, close: closeFingering },
    fingeringPanel: variant => fingering.open && fingering.Panel && fingeringId !== null && !performing && (
      // The docked panel hands the keys back to the sheet as it steps; a sheet or the inspector keeps the focus.
      <fingering.Panel inst={doc.inst} recorderSystem={doc.recorderSystem} notes={panelNotes} currentId={fingeringId}
        variant={variant === 'panel' ? undefined : variant} lyric={derived.byId[fingeringId]?.lyric}
        onStep={id => { select(id, variant === 'panel'); setFingeringId(id); }} onPick={(id, k) => pickFingering(variant, id, k)}
        onClose={closeFingering} />
    ),
    keys: {
      button: hasKeyboard && <KeysButton ref={keys.buttonRef} open={keys.open} onToggle={keys.toggleFromButton} />,
      panel: hasKeyboard && keys.open && (
        <KeysPanel mode={mode} apple={apple} flash={keys.flash} searchRef={keys.searchRef} onClose={keys.close} variant={KEYS_PANEL[formFactor]} />
      ),
      close: keys.close,
      hide: keys.hide,
    },
    modeSwitch: (
      <ModeSwitch mode={mode} keys={hasKeyboard ? { apple } : undefined} editOnly={touch} onIntent={preloadPanel} onMode={(m, byClick) => { preloadPanel(m); changeMode(m, byClick); }} />
    ),
    mode,
    changeMode,
    onToolbarKey,
  };

  // The page's only branch on the form factor.
  if (phone) return <PhoneSheet parts={parts} />;
  if (touch) return <TabletSheet parts={parts} portrait={formFactor === 'tabletPortrait'} />;
  return <DesktopSheet parts={parts} />;
}
