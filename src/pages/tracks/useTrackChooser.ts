import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { previewTrack, stopPreview } from '../../audio/player';
import { displayName, inst } from '../../domain/instruments';
import { buildDoc, type BuildOptions } from '../../import/buildDoc';
import { buildOptionsFor, defaultBuildOptions } from '../../import';
import { analyseTracks, usableTracks, type TrackInfo } from '../../import/melody';
import { ImportError, type ParsedSong, type ParsedTrack } from '../../import/types';
import { useApp } from '../../state/store';

const PREVIEW_SECONDS = 8;

export type Tag = TrackInfo['tags'][number] | 'Below range' | "Can't be played";

export interface Row { track: ParsedTrack; info: TrackInfo; num: number; usable: boolean; below: boolean; tags: Tag[] }

const capitalise = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** "Flute · channel 1": the part's instrument and MIDI channel, as far as the file names them. */
export function instrumentLine(t: ParsedTrack): string {
  const parts = [t.instrument ? capitalise(t.instrument) : '', t.channel !== null ? `channel ${t.channel}` : ''];
  return parts.filter(Boolean).join(' · ');
}

/** The song's length in quarter notes: the end of its last note. */
function songLength(song: ParsedSong): number {
  let end = 0;
  for (const t of song.tracks) for (const n of t.notes) end = Math.max(end, n.start + n.dur);
  return end;
}

/** "1:52" for 112 seconds. */
export function clock(seconds: number): string {
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** "single notes, lyrics attached, highest average pitch" for the recommended row. */
function recommendReasons(rec: Row, rows: Row[]): string {
  const out: string[] = [];
  if (rec.info.tags.includes('Single notes')) out.push('single notes');
  if (rec.info.tags.includes('Lyrics')) out.push('lyrics attached');
  const avg = (r: Row) => r.track.notes.reduce((a, n) => a + n.midi, 0) / r.track.notes.length;
  if (rows.filter(r => r.usable).every(r => r === rec || avg(r) < avg(rec))) out.push('highest average pitch');
  return out.join(', ');
}

/**
 * Choosing the part of a song to make a sheet from: the rows, the picked one, the build options, the 8-second
 * preview and Make the sheet. The desktop Tracks page and the touch New sheet's Choose a part lay it out.
 * A preview still sounding stops when the chooser goes.
 */
export function useTrackChooser(song: ParsedSong) {
  const instId = useApp(st => st.instId);
  const prefs = useApp(st => st.prefs);
  const setDoc = useApp(st => st.setDoc);
  const navigate = useNavigate();
  const instrument = inst(instId);
  const instLabel = displayName(instrument);
  const bandLo = instrument.lo - instrument.off;
  const bandHi = instrument.hi - instrument.off;

  useEffect(() => stopPreview, []);

  // The track whose preview is sounding; its button shows Stop until the preview ends or is stopped.
  const [previewing, setPreviewing] = useState<string | null>(null);
  function togglePreview(track: ParsedTrack) {
    if (previewing === track.id) { stopPreview(); setPreviewing(null); return; }
    setPreviewing(track.id);
    previewTrack(track.notes, song.tempo, PREVIEW_SECONDS, () => setPreviewing(null));
  }

  const rows = useMemo<Row[]>(() => {
    const infos = analyseTracks(song);
    return song.tracks.map((track, i) => {
      const usable = !track.percussion && track.notes.length > 0;
      const below = usable && track.notes.filter(n => n.midi < bandLo).length > track.notes.length / 2;
      const tags: Tag[] = [...infos[i].tags];
      if (below) tags.push('Below range');
      if (track.percussion) tags.push("Can't be played");
      return { track, info: infos[i], num: i + 1, usable, below, tags };
    });
  }, [song, bandLo]);

  // A song without a usable track still lists its rows, all disabled, with nothing to make.
  const [opts, setOpts] = useState<BuildOptions>(() => usableTracks(song).length > 0
    ? defaultBuildOptions(song, instId, prefs)
    : buildOptionsFor(song, song.tracks[0]?.id ?? '', instId, prefs));
  const [error, setError] = useState<string | null>(null);

  const selected = rows.find(r => r.track.id === opts.trackId) ?? rows[0];
  const recommended = rows.find(r => r.info.recommended);
  const length = songLength(song);
  const pitches = rows.filter(r => r.usable).flatMap(r => [r.info.stats.min, r.info.stats.max]);

  function choose(trackId: string) {
    setError(null);
    setOpts(buildOptionsFor(song, trackId, instId, prefs));
  }

  function make() {
    try {
      setDoc(buildDoc(song, { ...opts, instId, prefs }));
      navigate('/sheet');
    } catch (e) {
      setError(e instanceof ImportError ? e.userMessage : 'The sheet could not be made from this track.');
    }
  }

  return {
    rows, selected, recommended, reasons: recommended ? recommendReasons(recommended, rows) : '',
    opts, setOpts, choose, make, error, previewing, togglePreview,
    length, low: Math.min(bandLo, ...pitches) - 1, high: Math.max(bandHi, ...pitches) + 1, bandLo, bandHi, instLabel,
    otherSources: rows.filter(r => r.usable && r !== selected),
    lyricSources: rows.filter(r => r.track.lyrics.length > 0),
  };
}

export type TrackChooser = ReturnType<typeof useTrackChooser>;
