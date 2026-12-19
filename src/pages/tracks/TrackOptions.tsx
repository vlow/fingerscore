import { noteNameFlat } from '../../domain/instruments';
import type { TrackChooser } from './useTrackChooser';
import s from '../Tracks.module.css';

/** What the picked part needs said: ready, reduced from chords, or moved up by octaves. */
export interface PartHint { tone: 'teal' | 'amber'; icon: string; text: string }

export function hintsFor({ selected, instLabel }: TrackChooser): PartHint[] {
  const hints: PartHint[] = [];
  const { stats } = selected.info;
  if (selected.usable && stats.maxSimultaneous === 1 && !selected.below) {
    hints.push({ tone: 'teal', icon: '✓', text: `One note at a time — ready for the ${instLabel}.` });
  }
  if (selected.info.tags.includes('Chords')) {
    hints.push({
      tone: 'amber', icon: '!',
      text: `Plays up to ${stats.maxSimultaneous} notes at once. A ${instLabel} plays one, so we’ll reduce it to a single line.`,
    });
  }
  if (selected.below) {
    hints.push({
      tone: 'amber', icon: '!',
      text: `${noteNameFlat(stats.min)}–${noteNameFlat(stats.max)} is far below the ${instLabel}. It will be moved up by octaves, which changes its character.`,
    });
  }
  return hints;
}

/** One build option as data: the desktop renders it as a labelled select, the touch layout as a settings row. */
export interface OptionField {
  key: 'keep' | 'chords' | 'lyrics';
  /** The desktop field's label: "Chord symbols from". */
  label: string;
  /** The touch row's label: "Chord symbols". */
  short: string;
  value: string;
  options: { value: string; label: string }[];
  set(value: string): void;
}

/** "From chords, keep" on a part with chords; else null. */
export function keepField({ selected, opts, setOpts }: TrackChooser): OptionField | null {
  if (!selected.info.tags.includes('Chords')) return null;
  return {
    key: 'keep', label: 'From chords, keep', short: 'From chords, keep', value: opts.keep,
    options: [{ value: 'top', label: 'Top note (usually the tune)' }, { value: 'bottom', label: 'Bottom note' }],
    set: v => setOpts({ ...opts, keep: v as 'top' | 'bottom' }),
  };
}

/** Where the chord symbols and the lyrics come from. */
export function extraFields(chooser: TrackChooser): OptionField[] {
  const { selected, opts, setOpts } = chooser;
  const chordFile = selected.track.chords.length > 0 ? [{ value: 'file', label: 'Chord symbols in the file' }] : [];
  return [
    {
      key: 'chords', label: 'Chord symbols from', short: 'Chord symbols', value: opts.chordsFrom ?? '',
      options: [{ value: '', label: 'None' }, ...chordFile, ...chooser.otherSources.map(r => ({ value: r.track.id, label: `Detected from ${r.track.name}` }))],
      set: v => setOpts({ ...opts, chordsFrom: v || null }),
    },
    {
      key: 'lyrics', label: 'Lyrics from', short: 'Lyrics', value: opts.lyricsFrom ?? '',
      options: [{ value: '', label: 'None' }, ...chooser.lyricSources.map(r => ({ value: r.track.id, label: `${r.num} · ${r.track.name}` }))],
      set: v => setOpts({ ...opts, lyricsFrom: v || null }),
    },
  ];
}

/** The field's options for its select. */
export const OptionList = ({ field }: { field: OptionField }) => (
  <>{field.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</>
);

/** A labelled select, the desktop's look. */
function Field({ field }: { field: OptionField }) {
  return (
    <label className={s.field}>
      {field.label}
      <select className={s.select} value={field.value} onChange={e => field.set(e.target.value)}>
        <OptionList field={field} />
      </select>
    </label>
  );
}

/** The picked part's hints, and which note to keep from chords: the desktop's Selected card. */
export function SelectedHints({ chooser }: { chooser: TrackChooser }) {
  const keep = keepField(chooser);
  return (
    <>
      {hintsFor(chooser).map(h => (
        <div key={h.text} className={`${s.hint} ${h.tone === 'teal' ? s.hintTeal : s.hintAmber}`}>
          <span className={s.hintIcon} aria-hidden="true">{h.icon}</span>
          <span>{h.text}</span>
        </div>
      ))}
      {keep && <Field field={keep} />}
    </>
  );
}

/** Extras on the sheet: the desktop's card of where the chord symbols and the lyrics come from. */
export function ExtrasFields({ chooser }: { chooser: TrackChooser }) {
  return <>{extraFields(chooser).map(f => <Field key={f.key} field={f} />)}</>;
}
