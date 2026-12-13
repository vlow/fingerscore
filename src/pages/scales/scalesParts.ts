import type { ReactNode, RefObject } from 'react';
import type { ScaleDirection, ScaleId, ScaleRange } from '../../domain/scales';
import type { ScaleChartSlot, ScaleStaffProps } from '../../render/ScaleStaff';
import type { IntentProps } from '../../shell/lazy';
import type { FingeringVariant } from '../../ui/fingering/panelVariant';

export type KeysBy = 'read' | 'sound';

export const RANGES: { value: ScaleRange; content: string }[] = [
  { value: 'one', content: '1 octave' }, { value: 'two', content: '2 octaves' }, { value: 'all', content: 'Whole range' },
];
export const DIRECTIONS: { value: ScaleDirection; content: string }[] = [{ value: 'up', content: 'Up' }, { value: 'updown', content: 'Up & down' }];
export const BY: { value: KeysBy; content: string }[] = [{ value: 'read', content: 'You read' }, { value: 'sound', content: 'Sounds in' }];

function label<T extends string>(list: { value: T; content: string }[], value: T): string {
  return list.find(x => x.value === value)!.content.toLowerCase();
}

/**
 * The folded line's text: "1 octave · up", "2 octaves · up & down · sounds in". Key naming shows only on a transposing
 * instrument, and only when the keys are named by the sound.
 */
export function summaryOf(o: { range: ScaleRange; direction: ScaleDirection; by: KeysBy }, transposing: boolean): string {
  const parts = [label(RANGES, o.range), label(DIRECTIONS, o.direction)];
  if (transposing && o.by === 'sound') parts.push(label(BY, o.by));
  return parts.join(' · ');
}

/**
 * What the Scales page computes, for a layout to place: the desktop page or the touch page. The nodes are ready to
 * render; a layout adds its own headings and bars around them.
 */
export interface ScalesParts {
  caption: string;
  /** The staff's props without the desktop-only chart slot and click handler. */
  staff: ScaleStaffProps;
  sig: number;
  /** The labelled instrument select; with `selectClass`, the select in that look, its label for screen readers only. */
  instrument(selectClass?: string): ReactNode;
  /** The instrument's name as the select shows it: "Alto sax (E♭)". */
  instrumentName: string;
  /** The labelled scale-type select (desktop) and the same choices as data for a row of buttons. */
  scaleType: ReactNode;
  scaleTypes: { value: ScaleId; content: string }[];
  scaleId: ScaleId;
  setScale(id: ScaleId): void;
  /** The key chips with their "Name keys by" row. */
  keys: ReactNode;
  /** The "Name keys by" control alone, on a transposing instrument; else false. */
  keysBy: ReactNode;
  keyChips: { id: string; name: string; content: ReactNode }[];
  keyId: string;
  setKey(id: string): void;
  range: ReactNode;
  direction: ReactNode;
  /** Chart style, recorder system and the two checkboxes. */
  options: ReactNode;
  /** The "n notes have alternate fingerings" line with Reset, else false. */
  alternates: ReactNode;
  summary: string;
  /** Whether the touch layout's folded settings are open; stored with the settings. */
  settingsOpen: boolean;
  setSettingsOpen(open: boolean): void;
  /** The PDF error, the Play mode and Fingering load failures, and the status region. */
  notices: ReactNode;
  playMode: { node: ReactNode; enter(): void; buttonRef: RefObject<HTMLButtonElement>; intent: IntentProps };
  pdf: { busy: boolean; download(): void };
  print(): void;
  fingering: {
    wanted: boolean;
    toggle(): void;
    buttonRef: RefObject<HTMLButtonElement>;
    close(): void;
    /** The name of the note the panel shows: "E4". */
    noteName: string;
    /** The Fingering panel while it is open and loaded, else false. */
    panel(variant: FingeringVariant): ReactNode;
  };
  renderUnderChart: ScaleChartSlot;
  openPanel(index: number): void;
  /** The note selected in a touch layout's preview, by index; null when none is. */
  selected: number | null;
  select(index: number | null): void;
}
