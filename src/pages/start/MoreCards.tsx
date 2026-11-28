import { Link } from 'react-router-dom';
import { inst } from '../../domain/instruments';
import type { InstId } from '../../domain/types';
import { routeIntent } from '../../shell/routes';
import FamilyIcon from '../../ui/FamilyIcon';
import MiniStaff from './MiniStaff';
import s from './MoreCards.module.css';

interface Props {
  instId: InstId;
  /** Opens the newest saved sheet in Play mode, or a tune when nothing is saved. */
  onPlay(): void;
}

const SCALE = [0, 1, 2, 3, 4, 5, 6, 7];

/** The three other things fingerscore does, each a card with a small picture and a link. */
export default function MoreCards({ instId, onPlay }: Props) {
  return (
    <section aria-label="More in fingerscore" className={s.cards}>
      <div className={s.card}>
        <span className={s.eyebrow}>Scales</span>
        <h2 className={s.title}>Play scales</h2>
        <div className={s.picture}><MiniStaff steps={SCALE} gap={36} /></div>
        <p className={s.text}>Playing scales is one of the quickest ways to learn your instrument. See if it’s the right way for you.</p>
        <Link to="/scales" {...routeIntent('/scales')} className={s.link}>Open Scales →</Link>
      </div>
      <div className={s.card}>
        <span className={s.eyebrow}>Fingerings</span>
        <h2 className={s.title}>Look up a fingering</h2>
        <div className={`${s.picture} ${s.fingering}`}>
          <FamilyIcon family={inst(instId).group} size={64} />
          <span className={s.note}>
            <span className={s.noteName}>G4</span>
            <span className={s.holes}>
              <span className={s.hole} data-closed="" />
              <span className={s.hole} data-closed="" />
              <span className={s.hole} />
              <span className={s.press} />
            </span>
          </span>
        </div>
        <p className={s.text}>Pick any note and see which keys to press.</p>
        <Link to={`/fingerings?inst=${instId}`} {...routeIntent('/fingerings')} className={s.link}>Open Fingerings →</Link>
      </div>
      <div className={s.card}>
        <span className={s.eyebrow}>Play mode</span>
        <h2 className={s.title}>Play from the screen</h2>
        <div className={`${s.picture} ${s.screen}`}>
          <div className={s.paper} />
          <div className={s.bar}><span>‹</span><span>2 / 4</span><span>›</span><span className={s.auto}>Auto</span></div>
        </div>
        <p className={s.text}>
          Try Play mode: distraction-free, full-screen sheets that keep the screen awake. Turn pages with a Bluetooth pedal
          or let the sheet scroll at your tempo, with or without a metronome.
        </p>
        <button type="button" className={s.link} onClick={onPlay} {...routeIntent('/sheet')}>Open a sheet in Play mode →</button>
      </div>
    </section>
  );
}
