import { useId, useRef, useState } from 'react';
import { displayName, inst } from '../../domain/instruments';
import { useApp } from '../../state/store';
import DropZone from '../../ui/DropZone';
import Gallery from '../../ui/Gallery';
import InstrumentPicker from '../../ui/InstrumentPicker';
import MiniStaff from './MiniStaff';
import MoreCards from './MoreCards';
import TuneRow from './TuneRow';
import type { StartParts } from './startParts';
import s from '../Start.module.css';

// The hero's picture: a phrase with its charts, top hole first; the fourth note in the accent colour.
const HERO_STEPS = [2, 4, 4, 5, 6, 5, 4, 7];
const HERO_CHARTS = [[1, 1, 1], [1, 1, 0], [1, 1, 0], [1, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 0], [0, 0, 0]].map(c => c.map(Boolean));

/** The desktop start page: hero, the two-step maker, the gallery, the tune row and the cards. */
export default function DesktopStart({ parts }: { parts: StartParts }) {
  const { instId, prefs, missingSheet, error } = parts;
  const [libraryOpen, setLibraryOpen] = useState(false);
  const dropInput = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const makeId = useId();
  const instHeadingId = useId();
  const prefsId = useId();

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
          <InstrumentPicker value={instId} onChange={parts.setInstrument} labelledBy={instHeadingId} />
        </div>
        <div className={`${s.stepHead} ${s.head2}`}>
          <span className={s.stepNum} aria-hidden="true">2</span>
          <span className={s.stepTitle}>Your song</span>
          <span className={s.stepSub}>becomes a sheet for {displayName(inst(instId))}</span>
        </div>
        <div className={s.song}>
          <DropZone
            onSong={parts.acceptSong}
            onContinue={() => { const song = useApp.getState().song; if (song) parts.continueWith(song); }}
            onSheet={() => parts.bumpLibrary()}
            onShowLibrary={() => setLibraryOpen(true)}
            onUnsavedSheet={parts.openUnsaved}
            inputRef={dropInput}
            extra={(
              <button type="button" className={s.sample} onClick={() => void parts.openSample()}>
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
              <input type="checkbox" checked={prefs.easyRegister} onChange={e => parts.setPrefs({ easyRegister: e.target.checked })} />
              Easy register
            </label>
            <label className={s.chip} title="Prefer keys with few sharps or flats">
              <input type="checkbox" checked={prefs.fewAccidentals} onChange={e => parts.setPrefs({ fewAccidentals: e.target.checked })} />
              Few ♯ and ♭
            </label>
            <span className={s.prefsNote}>you can change the key on the sheet</span>
          </div>
        </div>
      </section>

      <Gallery
        version={parts.libraryVersion} emptyFocus={() => dropInput.current ?? heading.current}
        open={libraryOpen} onOpenChange={setLibraryOpen}
      />

      <TuneRow instrument={parts.instrumentName} onOpen={parts.openTune} />

      <MoreCards instId={instId} onPlay={parts.playSomething} />
    </div>
  );
}
