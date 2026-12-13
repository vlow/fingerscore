/** What the Options line summarises: the sources by part name, the note kept of a chord. */
export interface OptionsSet {
  lyricsFrom: string | null;
  /** `'file'`: the chord symbols the file holds; `{ part }`: detected from that part. */
  chordsFrom: 'file' | { part: string } | null;
  /** Only for a picked part with chords. */
  keep: 'top' | 'bottom' | null;
}

function chordsPart(from: OptionsSet['chordsFrom']): string {
  if (from === null) return 'no chord symbols';
  return from === 'file' ? 'chord symbols from the file' : `chords from ${from.part}`;
}

/** "Lyrics from Melody · no chord symbols", "No lyrics · chords from Chords · top note": the Options line's value. */
export function optionsSummary({ lyricsFrom, chordsFrom, keep }: OptionsSet): string {
  const parts = [lyricsFrom === null ? 'no lyrics' : `lyrics from ${lyricsFrom}`, chordsPart(chordsFrom)];
  if (keep) parts.push(`${keep} note`);
  const line = parts.join(' · ');
  return line.charAt(0).toUpperCase() + line.slice(1);
}
