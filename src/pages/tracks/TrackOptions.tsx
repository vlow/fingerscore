import type { ReactNode } from 'react';
import { noteNameFlat } from '../../domain/instruments';
import type { TrackChooser } from './useTrackChooser';
import s from '../Tracks.module.css';

function Hint({ tone, icon, children }: { tone: 'teal' | 'amber'; icon: string; children: ReactNode }) {
  return (
    <div className={`${s.hint} ${tone === 'teal' ? s.hintTeal : s.hintAmber}`}>
      <span className={s.hintIcon} aria-hidden="true">{icon}</span>
      <span>{children}</span>
    </div>
  );
}

/** What the picked part needs said: ready, reduced from chords (and which note to keep), or moved up by octaves. */
export function SelectedHints({ chooser }: { chooser: TrackChooser }) {
  const { selected, instLabel, opts, setOpts } = chooser;
  const chords = selected.info.tags.includes('Chords');
  return (
    <>
      {selected.usable && selected.info.stats.maxSimultaneous === 1 && !selected.below && (
        <Hint tone="teal" icon="✓">One note at a time — ready for the {instLabel}.</Hint>
      )}
      {chords && (
        <Hint tone="amber" icon="!">
          Plays up to {selected.info.stats.maxSimultaneous} notes at once. A {instLabel} plays one, so we’ll reduce it to a
          single line.
        </Hint>
      )}
      {selected.below && (
        <Hint tone="amber" icon="!">
          {noteNameFlat(selected.info.stats.min)}–{noteNameFlat(selected.info.stats.max)} is far below the {instLabel}. It
          will be moved up by octaves, which changes its character.
        </Hint>
      )}
      {chords && (
        <label className={s.field}>
          From chords, keep
          <select
            className={s.select} value={opts.keep}
            onChange={e => setOpts({ ...opts, keep: e.target.value as 'top' | 'bottom' })}
          >
            <option value="top">Top note (usually the tune)</option>
            <option value="bottom">Bottom note</option>
          </select>
        </label>
      )}
    </>
  );
}

/** Extras on the sheet: where the chord symbols and the lyrics come from. */
export function ExtrasFields({ chooser }: { chooser: TrackChooser }) {
  const { selected, opts, setOpts } = chooser;
  return (
    <>
      <label className={s.field}>
        Chord symbols from
        <select
          className={s.select} value={opts.chordsFrom ?? ''}
          onChange={e => setOpts({ ...opts, chordsFrom: e.target.value || null })}
        >
          <option value="">None</option>
          {selected.track.chords.length > 0 && <option value="file">Chord symbols in the file</option>}
          {chooser.otherSources.map(r => <option key={r.track.id} value={r.track.id}>Detected from {r.track.name}</option>)}
        </select>
      </label>
      <label className={s.field}>
        Lyrics from
        <select
          className={s.select} value={opts.lyricsFrom ?? ''}
          onChange={e => setOpts({ ...opts, lyricsFrom: e.target.value || null })}
        >
          <option value="">None</option>
          {chooser.lyricSources.map(r => <option key={r.track.id} value={r.track.id}>{r.num} · {r.track.name}</option>)}
        </select>
      </label>
    </>
  );
}

/** The picked part's hints and the extras, together: the touch Options fold. The desktop puts them in two cards. */
export default function TrackOptions({ chooser }: { chooser: TrackChooser }) {
  return (
    <>
      <SelectedHints chooser={chooser} />
      <ExtrasFields chooser={chooser} />
    </>
  );
}
