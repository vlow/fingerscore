import { useEffect, useRef, useState } from 'react';
import type { ParsedSong } from '../../import/types';
import { routeIntent } from '../../shell/routes';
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

/**
 * Choose a part (spec 6.2), inside the New sheet on phone and tablet: the song's parts, each with its piano roll under
 * it, the options folded into one line, and Make the sheet.
 */
export default function ChoosePart({ song, onBack }: { song: ParsedSong; onBack(): void }) {
  const chooser = useTrackChooser(song);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const { selected, error } = chooser;
  const parts = song.tracks.length;
  // Choose a part replaces the New sheet's list: focus moves to its heading, not to <body>.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);

  return (
    <div className={c.page}>
      <div className={c.top}>
        <button type="button" className={c.back} onClick={onBack}>‹ Back</button>
        <h3 ref={heading} tabIndex={-1} className={c.title}>Choose a part</h3>
      </div>
      <p className={c.file}>
        {song.file} · {parts} {parts === 1 ? 'part' : 'parts'} · {clock((chooser.length * 60) / song.tempo)}. Pick the one
        you play on {chooser.instLabel}.
      </p>
      <TrackRows chooser={chooser} layout="stacked" />
      <FoldCard title="Options" value={summaryOf(chooser)} open={optionsOpen} onToggle={setOptionsOpen}>
        <TrackOptions chooser={chooser} />
      </FoldCard>
      {error && <p role="alert" className={c.error}>{error}</p>}
      <button type="button" className={c.make} {...routeIntent('/sheet')} onClick={chooser.make} disabled={!selected.usable}>
        Make the sheet from {selected.track.name}
      </button>
    </div>
  );
}
