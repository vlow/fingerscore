import type { Tune } from '../../content/tunes';
import type { Doc, InstId } from '../../domain/types';
import type { ParsedSong } from '../../import/types';

/**
 * What `continueWith` and `openDemo` accept: Play mode, what to do with a song that has no single usable part (several,
 * or none), and for `openDemo` whether its result is still wanted once the song has arrived (false drops it, error included).
 */
export interface OpenOptions { play?: boolean; onChoose?(song: ParsedSong): void; wanted?(): boolean }

/**
 * What the start page computes, for a layout to place: the desktop page or a touch page. State and handlers live in
 * `Start`; the layouts own only their own view state.
 */
export interface StartParts {
  instId: InstId;
  /** The plain lower-case name for running text: "alto sax", "clarinet". */
  instrumentName: string;
  setInstrument(id: InstId): void;
  prefs: { easyRegister: boolean; fewAccidentals: boolean };
  setPrefs(p: Partial<StartParts['prefs']>): void;
  missingSheet: boolean;
  error: string | null;
  setError(e: string | null): void;
  /** A new song replaces the previous one and drops its sheet. */
  acceptSong(song: ParsedSong): void;
  /** One usable part: build the sheet and open it. More or none: `onChoose` if given, else go to the parts page. */
  continueWith(song: ParsedSong, opts?: OpenOptions): void;
  /** A song bundled under /demo. */
  openDemo(file: string, opts?: OpenOptions): Promise<void>;
  openSample(opts?: OpenOptions): Promise<void>;
  openTune(t: Tune, play: boolean): void;
  /** The newest saved sheet in Play mode; with none saved, the first tune. */
  playSomething(): void;
  libraryVersion: number;
  bumpLibrary(): void;
  openUnsaved(doc: Doc, fileName: string): void;
}
