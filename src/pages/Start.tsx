import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { TUNES, type Tune } from '../content/tunes';
import { inst } from '../domain/instruments';
import type { InstId } from '../domain/types';
import { buildDoc } from '../import/buildDoc';
import { defaultBuildOptions, parseFile } from '../import';
import { usableTracks } from '../import/melody';
import type { ParsedSong } from '../import/types';
import { isTouchLayout, useFormFactor } from '../shell/formFactor';
import { useLanding } from '../shell/landing';
import { lazyModule, lazyView } from '../shell/lazy';
import { listEntries } from '../state/library';
import { useApp } from '../state/store';
import { errorMessage } from '../ui/importFile';
import DesktopStart from './start/DesktopStart';
import type { OpenOptions, StartParts } from './start/startParts';

const SAMPLE = 'Auld_Lang_Syne.mid';

/** The phone and tablet layout is a chunk of its own: the desktop never loads it. */
export const touchStartModule = lazyModule(() => import('./start/TouchStart').then(m => m.default));
const TouchStart = lazyView(touchStartModule);
/** The landing page (spec 4), on touch only, before the visitor enters the app. */
export const landingModule = lazyModule(() => import('./start/Landing').then(m => m.default));
const Landing = lazyView(landingModule);

/** "Alto sax (E♭)" → "alto sax", "Clarinet (B♭)" → "clarinet". */
const plainName = (id: InstId) => inst(id).name.replace(/ \([^)]*\)$/, '').toLowerCase();

export default function Start() {
  const instId = useApp(st => st.instId);
  const prefs = useApp(st => st.prefs);
  const setPreferredInstrument = useApp(st => st.setPreferredInstrument);
  const setPrefs = useApp(st => st.setPrefs);
  const setSong = useApp(st => st.setSong);
  const setDoc = useApp(st => st.setDoc);
  const openUnsaved = useApp(st => st.openUnsaved);
  const navigate = useNavigate();
  const formFactor = useFormFactor();
  const { landing } = useLanding();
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

  /** A new song replaces the previous one and drops its sheet. */
  function acceptSong(song: ParsedSong) {
    setError(null);
    setSong(song);
    setDoc(null);
  }

  /** One usable track goes straight to the sheet, in Play mode if asked; otherwise the user picks the part. */
  function continueWith(song: ParsedSong, { play = false, onChoose }: OpenOptions = {}) {
    setError(null);
    const usable = usableTracks(song).length;
    if (usable !== 1 && onChoose) { onChoose(song); return; }
    if (usable !== 1) { navigate('/tracks'); return; }
    try {
      setDoc(buildDoc(song, defaultBuildOptions(song, instId, prefs)));
      navigate('/sheet', play ? { state: { playMode: true } } : undefined);
    } catch (e) {
      setError(errorMessage(e, song.file));
    }
  }

  /** A song bundled under /demo: the sample MIDI or a tune. */
  async function openDemo(file: string, opts: OpenOptions = {}) {
    setError(null);
    const wanted = () => opts.wanted?.() ?? true;
    try {
      const res = await fetch(`/demo/${file}`);
      if (!res.ok) throw new Error(res.statusText);
      const song = await parseFile(new File([await res.arrayBuffer()], file));
      if (!wanted()) return;
      acceptSong(song);
      continueWith(song, opts);
    } catch (e) {
      if (wanted()) setError(errorMessage(e, file));
    }
  }

  const openTune = (t: Tune, play: boolean) => void openDemo(t.file, { play });

  /** The newest saved sheet in Play mode; with none saved, the first tune. */
  function playSomething() {
    const newest = listEntries()[0];
    if (newest) navigate(`/sheet?id=${encodeURIComponent(newest.id)}&mode=play`);
    else openTune(TUNES[0], true);
  }

  const parts: StartParts = {
    instId, instrumentName: plainName(instId), setInstrument: setPreferredInstrument,
    prefs, setPrefs, missingSheet, error, setError,
    acceptSong, continueWith, openDemo, openSample: opts => openDemo(SAMPLE, opts), openTune, playSomething,
    libraryVersion, bumpLibrary: () => setLibraryVersion(n => n + 1), openUnsaved,
  };
  if (!isTouchLayout(formFactor)) return <DesktopStart parts={parts} />;
  if (landing) {
    return <Landing phone={formFactor === 'phone'} portrait={formFactor === 'tabletPortrait'} prefetchHome={touchStartModule.prefetch} />;
  }
  return <TouchStart parts={parts} phone={formFactor === 'phone'} />;
}
