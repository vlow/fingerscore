import { useEffect, useRef, useState } from 'react';
import type { ParsedSong } from '../../import/types';
import FoldCard from '../../ui/touch/FoldCard';
import { optionsSummary, type OptionsSet } from '../tracks/optionsSummary';
import TrackOptions from '../tracks/TrackOptions';
import TrackRows from '../tracks/TrackRows';
import { clock, useTrackChooser, type TrackChooser } from '../tracks/useTrackChooser';
import c from './ChoosePart.module.css';

/** The Options line's value from the chooser: track ids become part names. */
function summaryOf({ opts, rows, selected }: TrackChooser): string {
  const name = (id: string) => rows.find(r => r.track.id === id)?.track.name ?? '';
  let chordsFrom: OptionsSet['chordsFrom'] = null;
  if (opts.chordsFrom === 'file') chordsFrom = 'file';
  else if (opts.chordsFrom) chordsFrom = { part: name(opts.chordsFrom) };
  return optionsSummary({
    lyricsFrom: opts.lyricsFrom ? name(opts.lyricsFrom) : null,
    chordsFrom,
    keep: selected.info.tags.includes('Chords') ? opts.keep : null,
  });
}

/** What the New sheet's header offers on the right while Choose a part shows: Make, for the picked part. */
export interface MakeAction { name: string; make(): void; disabled: boolean }

/**
 * Choose a part (spec 6.2), inside the New sheet on phone and tablet: the song's file line, the options folded into one
 * line, then the song's parts, each with its piano roll under it. The New sheet's header holds ‹ Back and Make
 * (`onAction` hands Make over).
 */
export default function ChoosePart({ song, onAction }: { song: ParsedSong; onAction(action: MakeAction): void }) {
  const chooser = useTrackChooser(song);
  const [optionsOpen, setOptionsOpen] = useState(false);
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
      <FoldCard title="Options" value={summaryOf(chooser)} open={optionsOpen} onToggle={setOptionsOpen}>
        <TrackOptions chooser={chooser} />
      </FoldCard>
      {error && <p role="alert" className={c.error}>{error}</p>}
      <TrackRows chooser={chooser} layout="stacked" />
    </div>
  );
}
