import { useEffect, useRef } from 'react';
import type { ParsedSong } from '../../import/types';
import { extraFields, hintsFor, keepField, OptionList, type OptionField } from '../tracks/TrackOptions';
import TrackRows from '../tracks/TrackRows';
import { clock, useTrackChooser } from '../tracks/useTrackChooser';
import c from './ChoosePart.module.css';

/**
 * One option as a settings row (design board "Choose a part, the options", A): its name, its value in grey and a
 * chevron. The system's select lies over the row, invisible, so a tap opens the system's picker.
 */
function OptionRow({ field }: { field: OptionField }) {
  const shown = field.options.find(o => o.value === field.value)?.label ?? '';
  return (
    <label className={c.row}>
      <span className={c.name}>{field.short}</span>
      <span className={c.value} aria-hidden="true">{shown}</span>
      <svg className={c.chevron} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
      <select className={c.select} value={field.value} onChange={e => field.set(e.target.value)}>
        <OptionList field={field} />
      </select>
    </label>
  );
}

/** What the New sheet's header offers on the right while Choose a part shows: Make, for the picked part. */
export interface MakeAction { name: string; make(): void; disabled: boolean }

/**
 * Choose a part (spec 6.2), inside the New sheet on phone and tablet: the song's file line, the options as settings
 * rows (lyrics, chord symbols, and which note to keep on a part with chords) with the picked part's hints under them,
 * then the song's parts, each with its piano roll under it. The New sheet's header holds ‹ Back and Make
 * (`onAction` hands Make over).
 */
export default function ChoosePart({ song, onAction }: { song: ParsedSong; onAction(action: MakeAction): void }) {
  const chooser = useTrackChooser(song);
  const { selected, error } = chooser;
  const parts = song.tracks.length;
  // Make builds with the options as they are when it is tapped; the header is told only when its name or state changes.
  const latest = useRef(chooser.make);
  latest.current = chooser.make;
  const name = `Make the sheet from ${selected.track.name}`;
  const disabled = !selected.usable;
  useEffect(() => {
    onAction({ name, make: () => latest.current(), disabled });
  }, [onAction, name, disabled]);

  return (
    <div className={c.page}>
      <p className={c.file}>
        {song.file} · {parts} {parts === 1 ? 'part' : 'parts'} · {clock((chooser.length * 60) / song.tempo)}. Pick the one
        you play on {chooser.instLabel}.
      </p>
      <div role="group" aria-label="Options" className={c.rows}>
        {[...extraFields(chooser).reverse(), keepField(chooser)].map(f => f && <OptionRow key={f.key} field={f} />)}
      </div>
      {hintsFor(chooser).map(h => (
        <p key={h.text} className={`${c.hint} ${h.tone === 'teal' ? c.hintTeal : c.hintAmber}`}>
          <span aria-hidden="true">{h.icon}</span> {h.text}
        </p>
      ))}
      {error && <p role="alert" className={c.error}>{error}</p>}
      <TrackRows chooser={chooser} layout="stacked" />
    </div>
  );
}
