import { useState } from 'react';
import { Link } from 'react-router';
import { displayName } from '../../domain/instruments';
import { routeIntent } from '../../shell/routes';
import { fingeringTitle } from '../../ui/fingering/panelVariant';
import BottomSheet from '../../ui/touch/BottomSheet';
import KeySheet from './KeySheet';
import MoreMenu from './MoreMenu';
import type { SheetParts } from './sheetParts';
import s from './PhoneSheet.module.css';

const Icon = ({ d, fill = false, size = 24 }: { d: string; fill?: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill={fill ? 'currentColor' : 'none'}
    stroke={fill ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

// Icons from the iPhone board.
const BACK = 'M15 18l-6-6 6-6';
const MORE = 'M5 12h0M12 12h0M19 12h0';
const KEY = 'M4 17h16M7 13l3-8 3 8M8.2 10h3.6M16 7v6l3-1.5';
const PLAY = 'M7 4.5v15l12-7.5z';
const STOP = 'M7 6h10v12H7z';
const PLAY_MODE = 'M4 5h16v11H4zM9 20h6M12 16v4';

type Open = 'key' | 'more' | null;

/**
 * The sheet page on a phone (design 6.1, after the iPhone board): a top bar with Sheets, the title and More, the line
 * with the instrument and key, the paper at the screen's width, and Key, Listen and Play mode at the bottom. The Key,
 * Note and More sheets slide up over it. No Edit in phase 1 (design 6.4).
 */
export default function PhoneSheet({ parts }: { parts: SheetParts }) {
  const { doc, derived, listen, fingering } = parts;
  const [open, setOpen] = useState<Open>(null);
  const [tempo, setTempo] = useState(false);
  const close = () => setOpen(null);
  const title = doc.title.trim() || 'Untitled sheet';
  const note = fingering.noteId === null ? undefined : derived.byId[fingering.noteId];

  return (
    <div className={s.page}>
      {parts.playMode}
      <header className={s.top} data-top-bar="" data-print-hide="">
        <div className={s.bar}>
          <span className={s.barSide}>
            <Link to="/" {...routeIntent('/')} className={s.back}><Icon d={BACK} />Sheets</Link>
          </span>
          <span className={s.barTitle}>{title}</span>
          <span className={`${s.barSide} ${s.barEnd}`}>
            {parts.keys.button}
            <button type="button" className={s.barButton} aria-label="More" onClick={() => setOpen('more')}>
              <Icon d={MORE} size={26} />
            </button>
          </span>
        </div>
        <button type="button" className={s.keyLine} onClick={() => setOpen('key')}>
          <span className={derived.counts.bad > 0 ? `${s.dot} ${s.dotWarn}` : s.dot} aria-hidden="true" />
          {`${displayName(derived.inst)} · ${derived.writtenKey} `}
          <span className={s.change}>Change</span>
        </button>
      </header>

      <div className={s.content}>
        <div data-print-hide="" className={s.notices}>
          {parts.banners}
          {parts.alerts}
          {parts.jumpNotice}
        </div>
        {parts.paper}
      </div>

      <div className={s.bottom} data-print-hide="">
        {tempo && <div className={s.tempo}>{listen.tempo}</div>}
        <div role="group" aria-label="Sheet tools" className={s.toolbar}>
          <button type="button" className={s.tool} onClick={() => setOpen('key')}><Icon d={KEY} />Key</button>
          <span className={s.listen}>
            <button type="button" className={`${s.tool} ${s.accent}`} onClick={listen.toggle}>
              <Icon d={listen.playing ? STOP : PLAY} fill />{listen.playing ? 'Stop' : 'Listen'}
            </button>
            <button type="button" className={s.tempoToggle} aria-label="Tempo" aria-expanded={tempo} onClick={() => setTempo(t => !t)}>▾</button>
          </span>
          <button ref={parts.playModeButton.ref} type="button" {...parts.playModeButton.intent} className={s.tool} onClick={parts.enterPlayMode}>
            <Icon d={PLAY_MODE} />Play mode
          </button>
        </div>
      </div>

      {/* The shortcuts list, where a keyboard is known (design 6.5): ? and the Keys button open it. */}
      <BottomSheet title="Keys" open={Boolean(parts.keys.panel) && open === null} onClose={parts.keys.close}>
        {parts.keys.panel}
      </BottomSheet>
      <BottomSheet title="Key" open={open === 'key'} onClose={close}>
        <KeySheet parts={parts} />
      </BottomSheet>
      <BottomSheet title={title} open={open === 'more'} onClose={close}>
        <MoreMenu parts={parts} onClose={close} />
      </BottomSheet>
      <BottomSheet title={note ? fingeringTitle({ name: note.spelled.name, rest: note.rest }) : 'Fingering'} open={fingering.open && open === null}
        onClose={fingering.close}>
        {parts.fingeringPanel('sheet')}
      </BottomSheet>
    </div>
  );
}
