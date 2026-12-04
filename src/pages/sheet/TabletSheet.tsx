import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import { routeIntent } from '../../shell/routes';
import { useSidebar } from '../../shell/frame/TabletFrame';
import TouchPopover from '../../ui/touch/TouchPopover';
import { UndoRedo } from '../../ui/UndoRedo';
import Inspector from './Inspector';
import MoreMenu from './MoreMenu';
import type { SheetParts } from './sheetParts';
import { preloadPanel } from './useEditPanelSlot';
import s from './TabletSheet.module.css';

const Icon = ({ d, fill = false, size = 22 }: { d: string; fill?: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill={fill ? 'currentColor' : 'none'}
    stroke={fill ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

// Icons from the iPad boards.
const SIDEBAR = 'M4 4h16v16H4zM9 4v16';
const BACK = 'M15 18l-6-6 6-6';
const PLAY = 'M7 4.5v15l12-7.5z';
const STOP = 'M7 6h10v12H7z';
const PLAY_MODE = 'M4 5h16v11H4zM9 20h6M12 16v4';
const SHARE = 'M12 3v12M8 7l4-4 4 4M5 13v7h14v-7';
const INSPECTOR = 'M4 4h16v16H4zM15 4v16';

/** The sticky toolbar's height: the inspector on the side stays in view below it. */
function useTopHeight() {
  const ref = useRef<HTMLElement>(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setHeight(el.offsetHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, []);
  return { ref, height };
}

/**
 * The sheet page on a tablet (design 6.2, 6.3, 6.4, after the iPad boards): a toolbar with the sidebar button, Sheets,
 * the title, Listen, Edit, Play mode, Share and more, and the inspector button; the paper fitted to its column; the
 * inspector on the right in landscape, under the paper in portrait. The shortcuts panel, where a keyboard is known,
 * opens in the inspector's place. Edit enters today's Edit mode.
 */
export default function TabletSheet({ parts, portrait }: { parts: SheetParts; portrait: boolean }) {
  const { doc, listen } = parts;
  const sidebar = useSidebar();
  const [inspector, setInspector] = useState(true);
  const [more, setMore] = useState(false);
  const [tempo, setTempo] = useState(false);
  const moreButton = useRef<HTMLButtonElement>(null);
  const top = useTopHeight();
  const title = doc.title.trim() || 'Untitled sheet';
  const editing = parts.mode !== 'view';
  const placement = portrait ? 'bottom' : 'side';
  const keysPanel = parts.keys.panel || null;
  const inspectorShown = inspector && keysPanel === null;

  const toggleEdit = () => {
    if (editing) { parts.changeMode('view', true); return; }
    preloadPanel('notes');
    parts.changeMode('notes', true);
  };
  // The inspector button shows the inspector in the place the shortcuts panel took, else hides or shows it.
  const toggleInspector = () => {
    if (keysPanel !== null) { parts.keys.hide(); setInspector(true); return; }
    setInspector(on => !on);
  };

  let slot: ReactNode = keysPanel;
  if (slot === null && inspector) slot = <Inspector parts={parts} placement={placement} />;

  return (
    <div className={`${s.page} ${portrait ? s.portrait : s.landscape}`} style={{ '--sheet-top': `${top.height}px` } as CSSProperties}>
      {parts.playMode}
      <header ref={top.ref} className={s.top} data-print-hide="">
        <div role="group" aria-label="Sheet tools" className={s.toolbar}>
          <button type="button" className={s.icon} aria-label="Sidebar" aria-expanded={sidebar.open} onClick={sidebar.toggle}>
            <Icon d={SIDEBAR} />
          </button>
          <Link to="/" {...routeIntent('/')} className={s.back}><Icon d={BACK} />Sheets</Link>
          <span className={s.title} data-title="">{title}</span>
          {editing && (
            <UndoRedo canUndo={parts.undo.can} canRedo={parts.redo.can} onUndo={parts.undo.run} onRedo={parts.redo.run}
              onFocusLost={parts.focusSheet} />
          )}
          <span className={s.listen}>
            <button type="button" className={s.tool} onClick={listen.toggle}>
              <Icon d={listen.playing ? STOP : PLAY} fill size={16} />{listen.playing ? 'Stop' : 'Listen'}
            </button>
            <button type="button" className={s.tempoToggle} aria-label="Tempo" aria-expanded={tempo} onClick={() => setTempo(t => !t)}>▾</button>
          </span>
          <button type="button" className={editing ? `${s.tool} ${s.done}` : s.tool} onClick={toggleEdit}>{editing ? 'Done' : 'Edit'}</button>
          <button ref={parts.playModeButton.ref} type="button" {...parts.playModeButton.intent} className={portrait ? s.icon : s.tool}
            aria-label={portrait ? 'Play mode' : undefined} onClick={parts.enterPlayMode}>
            <Icon d={PLAY_MODE} size={20} />{!portrait && 'Play mode'}
          </button>
          {parts.keys.button}
          <button ref={moreButton} type="button" className={s.icon} aria-label="Share and more" aria-haspopup="dialog" aria-expanded={more}
            onClick={() => setMore(true)}>
            <Icon d={SHARE} size={20} />
          </button>
          <button type="button" className={s.icon} aria-label="Inspector" aria-pressed={inspectorShown} onClick={toggleInspector}>
            <Icon d={INSPECTOR} />
          </button>
        </div>
        {tempo && <div className={s.row}>{listen.tempo}</div>}
        {editing && (
          // The handler catches keys that bubble up from the mode switch; the div itself is not a control.
          <div role="presentation" className={s.row} onKeyDown={parts.onToolbarKey}>{parts.modeSwitch}</div>
        )}
      </header>

      <div className={s.body}>
        <div className={s.column}>
          <div data-print-hide="" className={s.notices}>
            {parts.banners}
            {parts.alerts}
            {parts.jumpNotice}
          </div>
          {parts.paper}
        </div>
        {slot !== null && <div className={s.slot} data-placement={placement} data-print-hide="">{slot}</div>}
      </div>

      <TouchPopover anchor={moreButton} open={more} onClose={() => setMore(false)} title={title}>
        <MoreMenu parts={parts} onClose={() => setMore(false)} />
      </TouchPopover>
    </div>
  );
}
