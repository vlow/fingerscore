import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { intentProps } from '../../shell/lazy';
import { scalePdfModule } from '../../pdf/request';
import { fingeringTitle } from '../../ui/fingering/panelVariant';
import BottomSheet from '../../ui/touch/BottomSheet';
import FoldCard from '../../ui/touch/FoldCard';
import { NoNoteSelected, useTopHeight } from '../../ui/touch/TabletPage';
import TouchPopover from '../../ui/touch/TouchPopover';
import { useSidebar } from '../../shell/frame/sidebar';
import { Icon, INSPECTOR, PLAY_MODE, SIDEBAR } from '../sheet/sheetIcons';
import { ScalePaper } from './ScalePaper';
import type { ScalesParts } from './scalesParts';
import { useScaleFit } from './useScaleFit';
import sr from '../../styles/srOnly.module.css';
import p from '../../ui/touch/TabletPage.module.css';
import t from './TouchScales.module.css';

// The phone board's More icon, and the instrument menu's chevron.
const MORE = 'M5 12h0M12 12h0M19 12h0';
const CHEVRON = 'M6 9l6 6 6-6';

interface Choice { id: string; name: string; content: ReactNode }

/** Whether `el` lies outside its row's visible part, sideways. */
function hiddenSideways(el: Element, row: Element): boolean {
  const r = row.getBoundingClientRect();
  const c = el.getBoundingClientRect();
  return c.left < r.left || c.right > r.right;
}

/**
 * A chip whose two lines would read run together ("Csounds E♭"): the lines are shown, the name ("C · sounds E♭") is read.
 * The name is the button's text, not an aria-label, so the shown text and the name need not match word for word.
 */
const ChoiceFace = ({ choice }: { choice: Choice }) => (
  <>
    <span className={t.face} aria-hidden="true">{choice.content}</span>
    <span className={sr.srOnly}>{choice.name}</span>
  </>
);

/**
 * Marks on `box` how far `row` is scrolled, for the fade at its ends and the pill under it: data-overflow when it scrolls
 * at all, data-start and data-end when there is more on that side, and --swipe-progress from 0 to 1. Set on the element,
 * not in state: a swipe re-renders nothing.
 */
function useSwipeMarks(box: RefObject<HTMLDivElement>, row: RefObject<HTMLDivElement>, content: unknown) {
  const update = useRef(() => {});
  useLayoutEffect(() => {
    const el = row.current;
    const marks = box.current;
    if (!el || !marks) return;
    const mark = (name: string, on: boolean) => { if (on) marks.setAttribute(name, ''); else marks.removeAttribute(name); };
    update.current = () => {
      const max = el.scrollWidth - el.clientWidth;
      const x = el.scrollLeft;
      mark('data-overflow', max > 1);
      mark('data-start', max > 1 && x > 1);
      mark('data-end', max > 1 && x < max - 1);
      marks.style.setProperty('--swipe-progress', String(max > 1 ? Math.min(1, Math.max(0, x / max)) : 0));
    };
    const run = () => update.current();
    run();
    el.addEventListener('scroll', run, { passive: true });
    const resize = new ResizeObserver(run);
    resize.observe(el);
    return () => { el.removeEventListener('scroll', run); resize.disconnect(); };
  }, [box, row]);
  // Other choices (another instrument's keys) change the width without a resize of the row.
  useLayoutEffect(() => update.current(), [content]);
}

/**
 * A row of choices as buttons, the current one pressed (design 4.1, 4.3, 4.4): one row that swipes sideways, the current
 * choice scrolled into view when it is out of sight. The row fades at a side with more choices, and a short pill under
 * it shows where it is scrolled to. On the tablet a small heading names the row (`heading`).
 */
function ChoiceRow({ label, choices, current, onPick, bleed, heading, className }: {
  label: string; choices: Choice[]; current: string; onPick(id: string): void; bleed: boolean; heading: boolean;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const headId = useId();
  useSwipeMarks(box, row, choices);
  useLayoutEffect(() => {
    const el = row.current;
    const pressed = el?.querySelector('[aria-pressed="true"]');
    if (el && pressed && hiddenSideways(pressed, el)) pressed.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [current]);
  return (
    <div ref={box} className={className ? `${t.swipeBox} ${className}` : t.swipeBox}>
      {heading && <span id={headId} className={t.rowHead}>{label}</span>}
      <div ref={row} role="group" aria-label={heading ? undefined : label} aria-labelledby={heading ? headId : undefined}
        className={bleed ? `${t.row} ${t.bleed}` : t.row}>
        {choices.map(c => (
          <button key={c.id} type="button" className={t.choice} aria-pressed={c.id === current} onClick={() => onPick(c.id)}>
            {c.name === c.content ? c.content : <ChoiceFace choice={c} />}
          </button>
        ))}
      </div>
      <div className={t.track} aria-hidden="true"><span className={t.pill} /></div>
    </div>
  );
}

/** Save as PDF and Print, in the phone's sheet or the tablet's popover. Each closes it first. */
function MoreItems({ parts, onClose }: { parts: ScalesParts; onClose(): void }) {
  const closing = (run: () => void) => () => { onClose(); run(); };
  return (
    <ul className={t.list}>
      <li>
        <button type="button" className={t.item} disabled={parts.pdf.busy} {...intentProps(scalePdfModule)} onClick={closing(parts.pdf.download)}>
          <span className={t.grow}>Save as PDF</span>
          {parts.pdf.busy && <span className={t.meta}>Preparing…</span>}
        </button>
      </li>
      <li><button type="button" className={t.item} onClick={closing(parts.print)}>Print</button></li>
    </ul>
  );
}

/**
 * The scale types and keys as rows of buttons, and the other settings folded into one line (design 4.1, 4.3). On the
 * tablet each row has a heading, and a hairline parts the scale types from the keys.
 */
function Choices({ parts, phone }: { parts: ScalesParts; phone: boolean }) {
  const types = parts.scaleTypes.map(o => ({ id: o.value, name: o.content, content: o.content }));
  return (
    <>
      <ChoiceRow label="Scale" choices={types} current={parts.scaleId} onPick={id => parts.setScale(id as ScalesParts['scaleId'])}
        bleed={phone} heading={!phone} />
      <ChoiceRow label="Key" choices={parts.keyChips} current={parts.keyId} onPick={parts.setKey} bleed={phone} heading={!phone}
        className={phone ? undefined : t.split} />
      <FoldCard title="Settings" value={parts.summary} open={parts.settingsOpen} onToggle={parts.setSettingsOpen}>
        <div className={t.settings}>
          {parts.keysBy}
          {parts.range}
          {parts.direction}
          {parts.options}
          {parts.alternates}
        </div>
      </FoldCard>
    </>
  );
}

/**
 * The scale fitted to the width; and what prints instead: the desktop's scale, as the PDF has it. A tap anywhere in a
 * note's column, its chart included, selects it and opens its fingering (`open`); a tap on the selected note unselects
 * it, as on the sheet.
 */
function Preview({ parts, open }: { parts: ScalesParts; open(index: number): void }) {
  const box = useRef<HTMLDivElement>(null);
  const fit = useScaleFit(box, parts.sig);
  const select = (index: number) => { parts.select(index); open(index); };
  const onSelect = (index: number | null) => {
    if (index === null) parts.select(null);
    else select(index);
  };
  const staff = { ...parts.staff, format: fit.format, selectedIndex: parts.selected, onSelect };
  return (
    <>
      <div ref={box} className={t.preview} data-preview="" data-print-hide="" style={{ '--scale-zoom': fit.zoom } as CSSProperties}>
        <ScalePaper caption={parts.caption} staff={staff} />
      </div>
      <div className={t.printOnly} data-print-only="">
        <ScalePaper caption={parts.caption} staff={parts.staff} page />
      </div>
    </>
  );
}

/**
 * The Scales page on a phone (design 4.1, 4.3): the instrument and More, the choices, the large Play mode button, then
 * the preview. A tap on a note opens its fingering in the Note sheet.
 */
function PhoneScales({ parts }: { parts: ScalesParts }) {
  const { fingering, playMode } = parts;
  const [more, setMore] = useState(false);
  const closeMore = () => setMore(false);
  const sheetPanel = fingering.panel('sheet');
  return (
    <div className={t.page}>
      {playMode.node}
      {/* The frame shows "Scales" large: the heading stays for screen readers only. */}
      <h1 className={sr.srOnly} data-print-hide="">Scales with fingerings</h1>
      <div className={t.top} data-print-hide="">
        {parts.instrument()}
        <button type="button" className={t.more} aria-label="More" aria-haspopup="dialog" aria-expanded={more} onClick={() => setMore(true)}>
          <Icon d={MORE} size={26} />
        </button>
      </div>
      <div className={t.controls} data-print-hide="">
        <Choices parts={parts} phone />
        <button ref={playMode.buttonRef} type="button" className={t.play} {...playMode.intent} onClick={playMode.enter}>
          <Icon d={PLAY_MODE} size={22} />
          Play mode
        </button>
      </div>
      {parts.notices}
      <Preview parts={parts} open={parts.openPanel} />
      <BottomSheet title="More" open={more} onClose={closeMore}><MoreItems parts={parts} onClose={closeMore} /></BottomSheet>
      <BottomSheet title={fingeringTitle({ name: fingering.noteName, rest: false })} open={Boolean(sheetPanel)} onClose={fingering.close}>
        {sheetPanel}
      </BottomSheet>
    </div>
  );
}

/**
 * The Scales page on a tablet (design 4.3, 4.4), after the sheet page's (TabletSheet): a toolbar with the sidebar button,
 * the title with the instrument menu under it, Play mode as the one filled button, More and the inspector button; the choices and the preview in the column; the inspector on the
 * right with the Fingering card. A tap on a note, I or "Show on instrument" fills the card, opens it and brings a hidden
 * inspector back.
 */
function TabletScales({ parts }: { parts: ScalesParts }) {
  const { fingering, playMode } = parts;
  const sidebar = useSidebar();
  const top = useTopHeight();
  const [inspector, setInspector] = useState(true);
  const [noteOpen, setNoteOpen] = useState(true);
  const [more, setMore] = useState(false);
  const moreButton = useRef<HTMLButtonElement>(null);
  const closeMore = () => setMore(false);
  const panel = fingering.panel('inspector');

  const reveal = () => { setInspector(true); setNoteOpen(true); };
  // The fingering opening, by I or "Show on instrument", shows it; a tap on a note shows it even while it is open.
  useEffect(() => {
    if (!fingering.wanted) return;
    setInspector(true);
    setNoteOpen(true);
  }, [fingering.wanted]);
  const openNote = (index: number) => { parts.openPanel(index); reveal(); };

  return (
    <div className={p.page} style={{ '--tablet-top': `${top.height}px` } as CSSProperties}>
      {playMode.node}
      <h1 className={sr.srOnly} data-print-hide="">Scales with fingerings</h1>
      <header ref={top.ref} className={p.top} data-print-hide="">
        <div role="group" aria-label="Scales tools" className={p.toolbar}>
          <button type="button" className={p.icon} aria-label="Sidebar" aria-expanded={sidebar.open} onClick={sidebar.toggle}>
            <Icon d={SIDEBAR} size={22} />
          </button>
          {/* The heading above names the page for screen readers; the instrument under the title is a menu. */}
          <div className={t.titleBlock}>
            <span className={t.pageTitle} aria-hidden="true">Scales</span>
            <span className={t.instPick}>
              <span className={t.instName} aria-hidden="true">{parts.instrumentName}<Icon d={CHEVRON} size={14} /></span>
              {parts.instrument(t.instSelect)}
            </span>
          </div>
          <button ref={playMode.buttonRef} type="button" {...playMode.intent} className={t.playTool} onClick={playMode.enter}>
            <Icon d={PLAY_MODE} size={18} />Play mode
          </button>
          <button ref={moreButton} type="button" className={p.icon} aria-label="More" aria-haspopup="dialog" aria-expanded={more}
            onClick={() => setMore(true)}>
            <Icon d={MORE} size={26} />
          </button>
          {/* Esc in the Fingering panel closes it and brings the focus back here. */}
          <button ref={fingering.buttonRef} type="button" className={p.icon} aria-label="Inspector" aria-pressed={inspector}
            onClick={() => setInspector(on => !on)}>
            <Icon d={INSPECTOR} size={22} />
          </button>
        </div>
      </header>

      <div className={p.body}>
        <div className={p.column}>
          <div className={t.controls} data-print-hide="">
            <Choices parts={parts} phone={false} />
          </div>
          {parts.notices}
          <Preview parts={parts} open={openNote} />
        </div>
        {inspector && (
          <div className={p.slot} data-print-hide="">
            <aside aria-label="Inspector" className={p.inspector}>
              <FoldCard title="Fingering" value={panel ? fingering.noteName : undefined} open={noteOpen} onToggle={setNoteOpen}>
                {panel || <NoNoteSelected />}
              </FoldCard>
            </aside>
          </div>
        )}
      </div>

      <TouchPopover anchor={moreButton} open={more} onClose={closeMore} title="More"><MoreItems parts={parts} onClose={closeMore} /></TouchPopover>
    </div>
  );
}

/**
 * The Scales page on a phone or a tablet (design 4): the instrument, the scale types and keys as rows of buttons, the
 * other settings folded into one line, Play mode, and the scale fitted to the width. Print and the PDF keep the
 * desktop's scale: a desktop-format copy prints, the preview does not.
 */
export default function TouchScales({ parts, phone }: { parts: ScalesParts; phone: boolean }) {
  return phone ? <PhoneScales parts={parts} /> : <TabletScales parts={parts} />;
}
