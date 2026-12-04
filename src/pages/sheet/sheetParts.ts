import type { KeyboardEvent, ReactNode, RefObject } from 'react';
import type { Derived } from '../../domain/derive';
import type { Doc } from '../../domain/types';
import type { SheetLayout } from '../../render/layout';
import type { IntentProps } from '../../shell/lazy';
import type { FingeringVariant } from '../../ui/fingering/panelVariant';
import type { Mode } from '../../ui/ModeSwitch';
import type { useFileActions } from './useFileActions';

interface Step { can: boolean; run(): void }

/**
 * What the sheet page computes, for a frame to lay out: the desktop page, the phone sheet or the tablet sheet. The
 * nodes are ready to place; a frame adds its own headings and bars around them.
 */
export interface SheetParts {
  doc: Doc;
  derived: Derived;
  layout: SheetLayout;
  /** The paper in its focusable scroll box, with its description and the selection's live region. */
  paper: ReactNode;
  /** The side cards' contents, without their headings. `text` is the Lyrics & chords card, an Edit card. */
  cards: { instrument: ReactNode; key: ReactNode; range: ReactNode; show: ReactNode; detected: ReactNode; text: ReactNode };
  listen: {
    playing: boolean;
    /** A note is selected: Listen starts there. */
    fromSelected: boolean;
    toggle(): void;
    /** The tempo field. */
    tempo: ReactNode;
    setTempo(tempo: number): void;
  };
  enterPlayMode(): void;
  /** The Play mode button's ref (focus returns there on the way out) and the handlers that start loading it. */
  playModeButton: { ref: RefObject<HTMLButtonElement>; intent: IntentProps };
  /** Play mode over the page while it is open, else null. */
  playMode: ReactNode;
  undo: Step;
  redo: Step;
  /** Puts the focus back on the sheet, for a control that disappears while it has the focus. */
  focusSheet(): void;
  file: ReturnType<typeof useFileActions>;
  saveError: string | null;
  /** The sheet came from a file with more than one usable track: "Change track" leads to /tracks. */
  changeTrack: boolean;
  banners: ReactNode;
  jumpNotice: ReactNode;
  /** One alert line for each thing that could not load or play. */
  alerts: ReactNode;
  selectedId: string | null;
  select(id: string | null): void;
  /** The Fingering panel: asked for (it shows once its code has arrived), the note it shows, and the ways to open it. */
  fingering: { open: boolean; noteId: string | null; show(id: string): void; toggle(): void; close(): void };
  /** The Fingering panel while it is open and loaded, else null. */
  fingeringPanel(variant: FingeringVariant): ReactNode | null;
  /**
   * The shortcuts panel's button and the panel (on the phone, for its Keys sheet); both null without a keyboard. `close`
   * stores the panel closed and gives the focus to the Keys button; `hide` makes room for the inspector and stores nothing.
   */
  keys: { button: ReactNode; panel: ReactNode; close(): void; hide(): void };
  modeSwitch: ReactNode;
  mode: Mode;
  changeMode(mode: Mode, byClick: boolean): void;
  /** For the toolbar around the mode switch and the playback controls: keys that bubble up from them. */
  onToolbarKey(e: KeyboardEvent<HTMLDivElement>): void;
}
