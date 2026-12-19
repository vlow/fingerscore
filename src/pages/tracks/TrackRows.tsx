import { useId } from 'react';
import { noteNameFlat } from '../../domain/instruments';
import PianoRoll from '../../ui/PianoRoll';
import { instrumentLine, type Row, type Tag, type TrackChooser } from './useTrackChooser';
import s from '../Tracks.module.css';
import t from './TrackRows.module.css';

const TAG_TONE: Record<Tag, string> = {
  Lyrics: s.tagTeal, 'Single notes': s.tagTeal, Chords: s.tagGrey, 'Below range': s.tagAmber, "Can't be played": s.tagGrey,
};

type Layout = 'side' | 'stacked';

function rollTone(row: Row, on: boolean): 'accent' | 'muted' | 'ghost' {
  if (!row.usable) return 'ghost';
  return on ? 'accent' : 'muted';
}

function atOnce(row: Row): string {
  if (!row.usable) return '—';
  const n = row.info.stats.maxSimultaneous;
  return n === 1 ? '1 note' : `up to ${n} notes`;
}

function PlayButton({ chooser, row }: { chooser: TrackChooser; row: Row }) {
  const { track } = row;
  const playing = chooser.previewing === track.id;
  return (
    <button
      type="button" className={s.play}
      aria-label={playing ? `Stop the preview of ${track.name}` : `Play a preview of ${track.name}`}
      onClick={() => chooser.togglePreview(track)}
    >
      {playing
        ? <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5" /></svg>
        : <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg>}
    </button>
  );
}

/** One part: its radio and name line, the instrument line, the stats on the desktop, its piano roll and preview. */
function TrackRow({ chooser, row, layout, idBase }: { chooser: TrackChooser; row: Row; layout: Layout; idBase: string }) {
  const on = row === chooser.selected;
  const nameId = `${idBase}-${row.num}`;
  const { stats } = row.info;
  const radio = (
    <input
      type="radio" name={idBase} className={s.radio} aria-labelledby={nameId}
      checked={on && row.usable} disabled={!row.usable} onChange={() => chooser.choose(row.track.id)}
    />
  );
  const nameLine = (
    <span className={s.nameLine}>
      <span id={nameId} className={s.name}>{row.num} · {row.track.name}</span>
      {row.info.recommended && <span className={s.recommended}>Recommended</span>}
      {row.tags.map(tag => <span key={tag} className={`${s.tag} ${TAG_TONE[tag]}`}>{tag}</span>)}
    </span>
  );
  const roll = (
    <PianoRoll
      notes={row.track.notes} length={chooser.length} low={chooser.low} high={chooser.high}
      band={{ lo: chooser.bandLo, hi: chooser.bandHi }} label={`Piano roll of ${row.track.name}`} tone={rollTone(row, on)}
    />
  );
  const play = row.usable && <PlayButton chooser={chooser} row={row} />;
  const rowProps = { 'data-testid': 'track-row', 'data-selected': on || undefined, 'data-disabled': !row.usable || undefined };

  if (layout === 'stacked') {
    // Touch (spec 6.2): the part on one line, its piano roll under it across the full width.
    return (
      <div {...rowProps} className={`${s.row} ${t.stacked}`}>
        <div className={t.line}>
          <label className={s.info}>
            {radio}
            <span className={s.infoText}>
              {nameLine}
              <span className={s.instrument}>{instrumentLine(row.track)}</span>
            </span>
          </label>
          {play}
        </div>
        <div className={t.roll}>{roll}</div>
      </div>
    );
  }

  return (
    <div {...rowProps} className={s.row}>
      <label className={s.info}>
        {radio}
        <span className={s.infoText}>
          {nameLine}
          <span className={s.instrument}>{instrumentLine(row.track)}</span>
          <span className={s.stats}>
            <span><span className={s.statLabel}>Notes</span> <strong>{stats.notes}</strong></span>
            <span><span className={s.statLabel}>Range</span>{' '}
              <strong>{row.usable ? `${noteNameFlat(stats.min)} – ${noteNameFlat(stats.max)}` : '—'}</strong></span>
            <span><span className={s.statLabel}>At once</span> <strong>{atOnce(row)}</strong></span>
          </span>
        </span>
      </label>
      <div className={s.preview}>
        {roll}
        {play}
      </div>
    </div>
  );
}

/**
 * The song's parts to choose from. `side`: the desktop Tracks page, each piano roll beside its part, with the legend of
 * the shaded band. `stacked`: touch, each piano roll under its part across the full width.
 */
export default function TrackRows({ chooser, layout }: { chooser: TrackChooser; layout: Layout }) {
  const idBase = `track${useId()}`;
  return (
    <fieldset className={layout === 'side' ? s.list : t.list}>
      <legend className={s.srOnly}>Tracks in this file</legend>
      {chooser.rows.map(row => <TrackRow key={row.track.id} chooser={chooser} row={row} layout={layout} idBase={idBase} />)}
      {layout === 'side' && (
        <div className={s.legend}>
          <span className={s.legendSwatch} aria-hidden="true" />
          Shaded band = range of your instrument ({chooser.instLabel}: {noteNameFlat(chooser.bandLo)}–{noteNameFlat(chooser.bandHi)}), before transposition
        </div>
      )}
    </fieldset>
  );
}
