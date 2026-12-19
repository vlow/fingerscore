import { Link, Navigate } from 'react-router';
import type { ParsedSong } from '../import/types';
import { useApp } from '../state/store';
import PageBar from '../ui/PageBar';
import { routeIntent } from '../shell/routes';
import Steps from '../ui/Steps';
import { ExtrasFields, SelectedHints } from './tracks/TrackOptions';
import TrackRows from './tracks/TrackRows';
import { clock, useTrackChooser } from './tracks/useTrackChooser';
import s from './Tracks.module.css';

export default function Tracks() {
  const song = useApp(st => st.song);
  if (!song) return <Navigate to="/" replace />;
  return <TrackChooser song={song} />;
}

function TrackChooser({ song }: { song: ParsedSong }) {
  const chooser = useTrackChooser(song);
  const { selected, recommended, reasons, error } = chooser;

  return (
    <>
      <PageBar left={<Steps current="track" />} right={<Link to="/" className={s.secondary}>Different file</Link>} />
      <div className={s.page}>
        <div className={s.head}>
          <div>
            <h1 className={s.h1}>Which part do you want to play?</h1>
            <div className={s.fileLine}>
              {song.file} · {song.format} · {song.tracks.length} {song.tracks.length === 1 ? 'track' : 'tracks'} ·{' '}
              {song.timeSig[0]}/{song.timeSig[1]} · ♩ = {Math.round(song.tempo)} · {clock((chooser.length * 60) / song.tempo)}
            </div>
          </div>
          {recommended && (
            <div className={s.picked}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3l1.9 5.8H20l-4.9 3.6 1.9 5.8L12 14.6l-4.9 3.6 1.9-5.8L4 8.8h6.1z" />
              </svg>
              <span>We picked <strong>{recommended.track.name}</strong>{reasons && `: ${reasons}`}.</span>
            </div>
          )}
        </div>

        <div className={s.body}>
          <TrackRows chooser={chooser} layout="side" />

          <aside className={s.side}>
            <section className={s.card} aria-labelledby="selected-h">
              <h2 id="selected-h" className={s.cardTitle}>Selected</h2>
              <div className={s.selectedName}>{selected.num} · {selected.track.name}</div>
              <SelectedHints chooser={chooser} />
            </section>

            <section className={s.card} aria-labelledby="extras-h">
              <h2 id="extras-h" className={s.cardTitle}>Extras on the sheet</h2>
              <ExtrasFields chooser={chooser} />
            </section>

            {error && <p role="alert" className={s.error}>{error}</p>}

            <button type="button" className={s.cta} data-primary="" {...routeIntent('/sheet')} onClick={chooser.make} disabled={!selected.usable}>
              Make the sheet from {selected.track.name}
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14" /><path d="M13 6l6 6-6 6" />
              </svg>
            </button>
          </aside>
        </div>

        <p className={s.note}>MusicXML files list parts here; a part with two voices shows each voice as its own row.</p>
      </div>
    </>
  );
}
