import type { ReactNode } from 'react';
import type { RecorderSystem } from '../../domain/fingerings';
import type { Instrument } from '../../domain/instruments';
import type { InstId } from '../../domain/types';
import type { SopranoShape } from '../../render/keymap/models';
import type { FingeringViewProps } from '../../ui/fingering/FingeringView';

export type NameBy = 'read' | 'sound';

export const SYSTEMS: { value: RecorderSystem; content: string }[] = [{ value: 'baroque', content: 'Baroque' }, { value: 'german', content: 'German fingering' }];
export const BY: { value: NameBy; content: string }[] = [{ value: 'read', content: 'You read' }, { value: 'sound', content: 'It sounds' }];
export const SHAPES: { value: SopranoShape; content: string }[] = [{ value: 'straight', content: 'Straight' }, { value: 'curved', content: 'Curved' }];

function label<T extends string>(list: { value: T; content: string }[], value: T): string {
  return list.find(x => x.value === value)!.content;
}

/**
 * The folded settings line's text: "You read", "It sounds · German fingering", "You read · Curved". Note naming shows
 * only on a transposing instrument, the system only on a recorder, the shape only on the soprano saxophone.
 */
export function summaryOf(o: { by: NameBy; system: RecorderSystem; shape: SopranoShape }, instId: InstId, kind: Instrument['kind'], transposing: boolean): string {
  const parts: string[] = [];
  if (transposing) parts.push(label(BY, o.by));
  if (kind === 'rec') parts.push(label(SYSTEMS, o.system));
  if (instId === 'ssax') parts.push(label(SHAPES, o.shape));
  return parts.length > 0 ? parts.join(' · ') : 'You read';
}

/**
 * What a layout may add to the FingeringView the page builds: the desktop's note picker and fingering list, the touch
 * page's one view at a time and its block before Keys by finger.
 */
export type FingeringsViewOptions = Pick<FingeringViewProps, 'onlyView' | 'foldKeys' | 'aboveChart' | 'belowChart' | 'beforeKeys' | 'keysBeside'>;

/**
 * What the Fingerings page computes, for a layout to place: the desktop page or the touch page. The nodes are ready to
 * render; a layout adds its own headings and bars around them.
 */
export interface FingeringsParts {
  /** The model's views of the instrument ("Front", "Back"…), for a view switch. */
  views: { id: string; label: string }[];
  /** "Note as you read it" or "Note as it sounds". */
  noteHeading: string;
  /** The labelled instrument select; with `labelHidden` its "for" label is read, not shown; with `selectClass`, in that look. */
  instrument(labelHidden: boolean, selectClass?: string): ReactNode;
  /** The instrument's name as the select shows it: "Alto sax (E♭)". */
  instrumentName: string;
  /** Recorder system and soprano shape, whichever apply; false when neither. */
  settings: ReactNode;
  /** The "Name notes as" control on a transposing instrument, else false. */
  nameBy: ReactNode;
  summary: string;
  /** The range strip (desktop and phone). */
  noteRow: ReactNode;
  /** The range as data, for the tablet's row of note chips: written pitches, named as the settings say. */
  range: {
    notes: number[];
    current: number;
    pick(pitch: number): void;
    name(pitch: number): string;
    /** Whether the note has more than one fingering. */
    multi(pitch: number): boolean;
    /** Whether the note is above the instrument's normal range. */
    extended(pitch: number): boolean;
  };
  /** The staff note picker with its ♭ ♮ ♯ row. */
  staffPicker: ReactNode;
  /** The list of the note's fingerings; null when it has none. */
  alternates: ReactNode | null;
  alternateCount: number;
  view(opts: FingeringsViewOptions): ReactNode;
}
