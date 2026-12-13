import { Link } from 'react-router';
import { timeAgo } from '../../domain/timeAgo';
import { routeIntent } from '../../shell/routes';
import type { LibraryEntry } from '../../state/library';
import { Incipit, playUrl, sheetUrl } from '../../ui/Gallery';
import { Icon, PLAY_MODE } from '../sheet/sheetIcons';
import t from './TouchStart.module.css';

interface Props {
  entries: LibraryEntry[];
  /** When the library was read, for "3 h ago". */
  now: Date;
  phone: boolean;
}

/** A sheet's Play mode link: a round screen button on the phone, a pill with its name on the tablet. */
const PlayLink = ({ entry, phone }: { entry: LibraryEntry; phone: boolean }) => (
  <Link to={playUrl(entry.id)} {...routeIntent('/sheet')} className={phone ? t.playRound : t.playPill} aria-label={`Play mode: ${entry.title}`}>
    <Icon d={PLAY_MODE} size={phone ? 22 : 16} />
    {!phone && 'Play mode'}
  </Link>
);

/**
 * The newest saved sheets (spec 5.1, 5.2). On the phone a row each: a tap on the row opens the sheet, the round button
 * opens it in Play mode. On the tablet a card each, with the sheet's first notes, Open and a Play mode pill.
 */
export default function SheetList({ entries, now, phone }: Props) {
  if (phone) {
    return (
      <ul className={t.rows}>
        {entries.map(e => (
          <li key={e.id} className={t.row}>
            <Link to={sheetUrl(e.id)} {...routeIntent('/sheet')} className={t.rowOpen}>
              <strong className={t.rowTitle}>{e.title}</strong>
              <span className={t.meta}>{e.inst} · {e.key} · {timeAgo(e.savedAt, now)}</span>
            </Link>
            <PlayLink entry={e} phone />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className={t.cards}>
      {entries.map(e => (
        <li key={e.id} className={t.card}>
          <strong className={t.cardTitle}>{e.title}</strong>
          <span className={t.meta}>{timeAgo(e.savedAt, now)}</span>
          <span className={t.meta}>{e.inst} · {e.key}</span>
          <Incipit entry={e} />
          <div className={t.cardActions}>
            <Link to={sheetUrl(e.id)} {...routeIntent('/sheet')} className={t.openLink} aria-label={`Open ${e.title}`}>Open</Link>
            <PlayLink entry={e} phone={false} />
          </div>
        </li>
      ))}
    </ul>
  );
}
