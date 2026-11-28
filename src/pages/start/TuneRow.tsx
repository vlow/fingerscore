import { TUNES, type Tune } from '../../content/tunes';
import MiniStaff from './MiniStaff';
import s from './TuneRow.module.css';

interface Props {
  /** "alto sax", in "Open Greensleeves for your alto sax". */
  instrument: string;
  onOpen(tune: Tune, play: boolean): void;
}

/** "Start with a tune": the bundled public-domain melodies, each opened as a sheet or straight in Play mode. */
export default function TuneRow({ instrument, onOpen }: Props) {
  return (
    <section aria-labelledby="tunes-h" className={s.row}>
      <div className={s.head}>
        <h2 id="tunes-h" className={s.title}>Start with a tune</h2>
        <span className={s.sub}>get right into it with our library of classics</span>
      </div>
      <ul className={s.tiles}>
        {TUNES.map(t => (
          <li key={t.file} className={s.tile}>
            <span className={s.name}>{t.title}</span>
            <span className={s.meta}>{t.meta}</span>
            <MiniStaff steps={t.incipit} />
            <div className={s.actions}>
              <button type="button" className={s.open} title={`Open ${t.title} for your ${instrument}`}
                aria-label={`Open ${t.title}`} onClick={() => onOpen(t, false)}>
                Open
              </button>
              <button type="button" className={s.play} title={`Open ${t.title} in Play mode`}
                aria-label={`Play mode: ${t.title}`} onClick={() => onOpen(t, true)}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 4h16v11H4z" /><path d="M12 15v5" /><path d="M8 20h8" />
                </svg>
                Play mode
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
