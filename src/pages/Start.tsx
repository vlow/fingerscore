import { useEffect, useId, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { TUNES, type Tune } from '../content/tunes';
import { displayName, inst } from '../domain/instruments';
import type { InstId } from '../domain/types';
import { buildDoc } from '../import/buildDoc';
import { defaultBuildOptions, parseFile } from '../import';
import { usableTracks } from '../import/melody';
import type { ParsedSong } from '../import/types';
import { listEntries } from '../state/library';
import { useApp } from '../state/store';
import DropZone, { errorMessage } from '../ui/DropZone';
import Gallery from '../ui/Gallery';
import InstrumentPicker from '../ui/InstrumentPicker';
import MiniStaff from './start/MiniStaff';
import MoreCards from './start/MoreCards';
import TuneRow from './start/TuneRow';
import s from './Start.module.css';

const SAMPLE = 'Auld_Lang_Syne.mid';

// The hero's picture: a phrase with its charts, top hole first; the fourth note in the accent colour.
const HERO_STEPS = [2, 4, 4, 5, 6, 5, 4, 7];
const HERO_CHARTS = [[1, 1, 1], [1, 1, 0], [1, 1, 0], [1, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 0], [0, 0, 0]].map(c => c.map(Boolean));

/** "Alto sax (E♭)" → "alto sax", "Clarinet (B♭)" → "clarinet". */
const plainName = (id: InstId) => inst(id).name.replace(/ \([^)]*\)$/, '').toLowerCase();

export default function Start() {
  const instId = useApp(st => st.instId);
  const prefs = useApp(st => st.prefs);
  const setPreferredInstrument = useApp(st => st.setPreferredInstrument);
  const setPrefs = useApp(st => st.setPrefs);
  const setSong = useApp(st => st.setSong);
  const setDoc = useApp(st => st.setDoc);
  const navigate = useNavigate();
  // The missing-sheet alert shows once: its history state is cleared, so a reload or Back does not show it
  // again, but it stays on screen until the page is left.
  const location = useLocation();
  const missingInState = (location.state as { missingSheet?: boolean } | null)?.missingSheet === true;
  const [missingSheet, setMissingSheet] = useState(missingInState);
  if (missingInState && !missingSheet) setMissingSheet(true);
  useEffect(() => {
    if (!missingInState) return;
    navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, { replace: true, state: null });
  }, [missingInState, location.pathname, location.search, location.hash, navigate]);
  const [error, setError] = useState<string | null>(null);
  const [libraryVersion, setLibraryVersion] = useState(0);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const dropInput = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const makeId = useId();
  const instHeadingId = useId();
  const prefsId = useId();

  /** A new song replaces the previous one and drops its sheet. */
  function acceptSong(song: ParsedSong) {
    setError(null);
    setSong(song);
    setDoc(null);
  }

  /** One usable track goes straight to the sheet, in Play mode if asked; otherwise the user picks the part. */
  function continueWith(song: ParsedSong, play = false) {
    setError(null);
    if (usableTracks(song).length !== 1) { navigate('/tracks'); return; }
    try {
      setDoc(buildDoc(song, defaultBuildOptions(song, instId, prefs)));
      navigate('/sheet', play ? { state: { playMode: true } } : undefined);
    } catch (e) {
      setError(errorMessage(e, song.file));
    }
  }

  /** A song bundled under /demo: the sample MIDI or a tune. */
  async function openDemo(file: string, play = false) {
    setError(null);
    try {
      const res = await fetch(`/demo/${file}`);
      if (!res.ok) throw new Error(res.statusText);
      const song = await parseFile(new File([await res.arrayBuffer()], file));
      acceptSong(song);
      continueWith(song, play);
    } catch (e) {
      setError(errorMessage(e, file));
    }
  }

  const openTune = (t: Tune, play: boolean) => void openDemo(t.file, play);

  /** The newest saved sheet in Play mode; with none saved, the first tune. */
  function playSomething() {
    const newest = listEntries()[0];
    if (newest) navigate(`/sheet?id=${encodeURIComponent(newest.id)}&mode=play`);
    else openTune(TUNES[0], true);
  }

  return (
    <div className={s.page}>
      <div className={s.hero}>
        <div className={s.intro}>
          <span className={s.eyebrow}>Learning by playing</span>
          <h1 ref={heading} tabIndex={-1} className={s.h1}>Sheet music with fingering charts for woodwinds</h1>
          <p className={s.lead}>Choose an instrument, drop a song. fingerscore picks an easy key and draws the fingering under every note.</p>
        </div>
        <div className={s.heroArt}><MiniStaff steps={HERO_STEPS} charts={HERO_CHARTS} gap={62} accent={3} /></div>
      </div>

      {missingSheet && <p role="alert" className={s.missing}>That sheet is no longer saved in this browser.</p>}

      <section aria-labelledby={makeId} className={s.make}>
        <h2 id={makeId} className={s.hidden}>Make a sheet</h2>
        <div className={`${s.stepHead} ${s.head1}`}>
          <span className={s.stepNum} aria-hidden="true">1</span>
          <span id={instHeadingId} className={s.stepTitle}>Your instrument</span>
        </div>
        <div className={s.picker}>
          <InstrumentPicker value={instId} onChange={setPreferredInstrument} labelledBy={instHeadingId} />
        </div>
        <div className={`${s.stepHead} ${s.head2}`}>
          <span className={s.stepNum} aria-hidden="true">2</span>
          <span className={s.stepTitle}>Your song</span>
          <span className={s.stepSub}>becomes a sheet for {displayName(inst(instId))}</span>
        </div>
        <div className={s.song}>
          <DropZone
            onSong={acceptSong}
            onContinue={() => { const song = useApp.getState().song; if (song) continueWith(song); }}
            onSheet={() => setLibraryVersion(n => n + 1)}
            onShowLibrary={() => setLibraryOpen(true)}
            onUnsavedSheet={(doc, name) => useApp.getState().openUnsaved(doc, name)}
            inputRef={dropInput}
            extra={(
              <button type="button" className={s.sample} onClick={() => void openDemo(SAMPLE)}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
                </svg>
                or try a sample song
              </button>
            )}
          />
          {error && <p role="alert" className={s.error}>{error}</p>}
          <div role="group" aria-labelledby={prefsId} className={s.prefs}>
            <span id={prefsId} className={s.prefsLabel}>Key preferences</span>
            <label className={s.chip} title="Prefer the easy register: no octave key or overblowing">
              <input type="checkbox" checked={prefs.easyRegister} onChange={e => setPrefs({ easyRegister: e.target.checked })} />
              Easy register
            </label>
            <label className={s.chip} title="Prefer keys with few sharps or flats">
              <input type="checkbox" checked={prefs.fewAccidentals} onChange={e => setPrefs({ fewAccidentals: e.target.checked })} />
              Few ♯ and ♭
            </label>
            <span className={s.prefsNote}>you can change the key on the sheet</span>
          </div>
        </div>
      </section>

      <Gallery
        version={libraryVersion} emptyFocus={() => dropInput.current ?? heading.current}
        open={libraryOpen} onOpenChange={setLibraryOpen}
      />

      <TuneRow instrument={plainName(instId)} onOpen={openTune} />

      <MoreCards instId={instId} onPlay={playSomething} />
    </div>
  );
}
