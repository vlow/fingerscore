import type { ReactNode, Ref } from 'react';
import { Link } from 'react-router';
import { timeAgo } from '../../domain/timeAgo';
import { routeIntent } from '../../shell/routes';
import type { LibraryEntry } from '../../state/library';
import { ConfirmDelete, Incipit, playUrl, sheetUrl } from '../../ui/Gallery';
import { BIN, Icon, PLAY_MODE } from '../sheet/sheetIcons';
import a from './SheetEdit.module.css';
import t from './TouchStart.module.css';

/** Show all's Edit mode: each sheet's delete button, and "Delete? [Delete] [Keep]" in place of a sheet's controls. */
export interface SheetEdit {
  /** The sheet whose delete is being confirmed. */
  confirmId: string | null;
  onAsk(id: string): void;
  onKeep(id: string): void;
  onDelete(id: string): void;
  binRef(id: string): Ref<HTMLButtonElement>;
}

interface Props {
  entries: LibraryEntry[];
  /** When the library was read, for "3 h ago". */
  now: Date;
  phone: boolean;
  /** Show all in Edit mode. */
  edit?: SheetEdit;
  /** The link that opens a sheet: the row on the phone, Open on the tablet. Show all moves focus to it. */
  linkRef?(id: string): Ref<HTMLAnchorElement>;
}

/** A sheet's Play mode link: a round screen button on the phone, a pill with its name on the tablet. */
const PlayLink = ({ entry, phone }: { entry: LibraryEntry; phone: boolean }) => (
  <Link to={playUrl(entry.id)} {...routeIntent('/sheet')} className={phone ? t.playRound : t.playPill} aria-label={`Play mode: ${entry.title}`}>
    <Icon d={PLAY_MODE} size={phone ? 22 : 16} />
    {!phone && 'Play mode'}
  </Link>
);

/** Play mode and, in Edit mode, the delete button; while a delete is confirmed, the confirm in their place. */
function Controls({ entry, phone, edit, open }: { entry: LibraryEntry; phone: boolean; edit?: SheetEdit; open?: ReactNode }) {
  if (edit?.confirmId === entry.id) {
    return <ConfirmDelete title={entry.title} look={a} onDelete={() => edit.onDelete(entry.id)} onKeep={() => edit.onKeep(entry.id)} />;
  }
  return (
    <>
      {open}
      <PlayLink entry={entry} phone={phone} />
      {edit && (
        <button ref={edit.binRef(entry.id)} type="button" className={a.bin} aria-label={`Delete ${entry.title}`} onClick={() => edit.onAsk(entry.id)}>
          <Icon d={BIN} size={20} />
        </button>
      )}
    </>
  );
}

/**
 * The saved sheets (spec 5.1, 5.2, 7). On the phone a row each: a tap on the row opens the sheet, the round button
 * opens it in Play mode. On the tablet a card each, with the sheet's first notes, Open and a Play mode pill.
 */
export default function SheetList({ entries, now, phone, edit, linkRef }: Props) {
  if (phone) {
    return (
      <ul className={t.rows}>
        {entries.map(e => (
          <li key={e.id} className={t.row}>
            <Link to={sheetUrl(e.id)} {...routeIntent('/sheet')} className={t.rowOpen} ref={linkRef?.(e.id)}>
              <strong className={t.rowTitle}>{e.title}</strong>
              <span className={t.meta}>{e.inst} · {e.key} · {timeAgo(e.savedAt, now)}</span>
            </Link>
            <Controls entry={e} phone edit={edit} />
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
            <Controls entry={e} phone={false} edit={edit} open={
              <Link to={sheetUrl(e.id)} {...routeIntent('/sheet')} className={t.openLink} aria-label={`Open ${e.title}`} ref={linkRef?.(e.id)}>Open</Link>
            } />
          </div>
        </li>
      ))}
    </ul>
  );
}
