import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { intentProps } from '../../shell/lazy';
import { scalePdfModule } from '../../pdf/request';
import { fingeringTitle } from '../../ui/fingering/panelVariant';
import BottomSheet from '../../ui/touch/BottomSheet';
import FoldCard from '../../ui/touch/FoldCard';
import SwipeRow from '../../ui/touch/SwipeRow';
import { InstrumentMenu, NoNoteSelected, TitleMenu, useTopHeight } from '../../ui/touch/TabletPage';
import TouchPopover from '../../ui/touch/TouchPopover';
import { useSidebar } from '../../shell/frame/sidebar';
import { Icon, INSPECTOR, PLAY_MODE, SIDEBAR } from '../sheet/sheetIcons';
import { ScalePaper } from './ScalePaper';
import type { ScalesParts } from './scalesParts';
import { useScaleFit } from './useScaleFit';
import sr from '../../styles/srOnly.module.css';
import p from '../../ui/touch/TabletPage.module.css';
import w from '../../ui/touch/SwipeRow.module.css';
import t from './TouchScales.module.css';

// The phone board's More icon.
const MORE = 'M5 12h0M12 12h0M19 12h0';

interface Choice { id: string; name: string; content: ReactNode }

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

/** A row of choices as buttons, the current one pressed (design 4.1, 4.3, 4.4), in a row that swipes. */
function ChoiceRow({ label, choices, current, onPick, phone, className }: {
  label: string; choices: Choice[]; current: string; onPick(id: string): void; phone: boolean; className?: string;
}) {
  return (
    <SwipeRow label={label} heading bleed={phone} className={className} current={current}>
      {choices.map(c => (
        <button key={c.id} type="button" className={w.chip} aria-pressed={c.id === current} onClick={() => onPick(c.id)}>
          {c.name === c.content ? c.content : <ChoiceFace choice={c} />}
        </button>
      ))}
    </SwipeRow>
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
        phone={phone} />
      <ChoiceRow label="Key" choices={parts.keyChips} current={parts.keyId} onPick={parts.setKey} phone={phone}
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
      {/* Under the frame's large title, as the tablet's toolbar has it (design 4.1). */}
      <div className={t.top} data-print-hide="">
        <InstrumentMenu name={parts.instrumentName} menu={parts.instrument} large />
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
          <TitleMenu title="Scales" name={parts.instrumentName} menu={parts.instrument} />
          <button ref={playMode.buttonRef} type="button" {...playMode.intent} className={p.filledTool} onClick={playMode.enter}>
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
