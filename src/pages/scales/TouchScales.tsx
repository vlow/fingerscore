import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { intentProps } from '../../shell/lazy';
import { scalePdfModule } from '../../pdf/request';
import { fingeringTitle } from '../../ui/fingering/panelVariant';
import { FingeringButton } from '../../ui/fingering/useFingeringPanel';
import BottomSheet from '../../ui/touch/BottomSheet';
import FoldCard from '../../ui/touch/FoldCard';
import TouchPopover from '../../ui/touch/TouchPopover';
import { Icon } from '../sheet/sheetIcons';
import { ScalePaper } from './ScalePaper';
import type { ScalesParts } from './scalesParts';
import { useScaleFit } from './useScaleFit';
import sr from '../../styles/srOnly.module.css';
import t from './TouchScales.module.css';

// The phone board's More icon.
const MORE = 'M5 12h0M12 12h0M19 12h0';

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
 * A row of choices as buttons, the current one pressed (design 4.1, 4.3): on the phone one row that swipes sideways,
 * the current choice scrolled into view when it is out of sight; on the tablet the choices wrap.
 */
function ChoiceRow({ label, choices, current, onPick, swipe }: {
  label: string; choices: Choice[]; current: string; onPick(id: string): void; swipe: boolean;
}) {
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = row.current;
    const pressed = el?.querySelector('[aria-pressed="true"]');
    if (swipe && el && pressed && hiddenSideways(pressed, el)) pressed.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [current, swipe]);
  return (
    <div ref={row} role="group" aria-label={label} className={swipe ? `${t.row} ${t.swipe}` : t.row}>
      {choices.map(c => (
        <button key={c.id} type="button" className={t.choice} aria-pressed={c.id === current} onClick={() => onPick(c.id)}>
          {c.name === c.content ? c.content : <ChoiceFace choice={c} />}
        </button>
      ))}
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
 * The Scales page on a phone or a tablet (design 4): the instrument, the scale types and keys as rows of buttons, the
 * other settings folded into one line, the Play mode button, and the scale fitted to the width. A tap on a chart opens
 * its fingering: in the Note sheet on the phone, in the panel beside the preview on the tablet. Print and the PDF keep
 * the desktop's scale: a desktop-format copy prints, the preview does not.
 */
export default function TouchScales({ parts, phone }: { parts: ScalesParts; phone: boolean }) {
  const { fingering, playMode } = parts;
  const [more, setMore] = useState(false);
  const moreButton = useRef<HTMLButtonElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const fit = useScaleFit(preview, parts.sig);
  const closeMore = () => setMore(false);
  const sheetPanel = phone && fingering.panel('sheet');
  const sidePanel = !phone && fingering.panel('panel');
  const types = parts.scaleTypes.map(o => ({ id: o.value, name: o.content, content: o.content }));

  const playButton = (
    <button ref={playMode.buttonRef} type="button" className={phone ? `${t.play} ${t.wide}` : t.play} {...playMode.intent}
      onClick={playMode.enter}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 4h16v11H4z" /><path d="M12 15v5" /><path d="M8 20h8" />
      </svg>
      Play mode
    </button>
  );
  const moreItems = <MoreItems parts={parts} onClose={closeMore} />;

  return (
    <div className={t.page}>
      {playMode.node}
      {/* On the phone the frame shows "Scales" large: the heading stays for screen readers only. */}
      <h1 className={phone ? sr.srOnly : t.h1} data-print-hide="">Scales with fingerings</h1>
      <div className={t.top} data-print-hide="">
        {parts.instrument}
        {!phone && <FingeringButton ref={fingering.buttonRef} open={fingering.wanted} onToggle={fingering.toggle} />}
        {!phone && playButton}
        <button ref={moreButton} type="button" className={t.more} aria-label="More" aria-haspopup="dialog" aria-expanded={more}
          onClick={() => setMore(true)}>
          <Icon d={MORE} size={26} />
        </button>
      </div>
      <div className={t.controls} data-print-hide="">
        <ChoiceRow label="Scale" choices={types} current={parts.scaleId} onPick={id => parts.setScale(id as ScalesParts['scaleId'])} swipe={phone} />
        <ChoiceRow label="Key" choices={parts.keyChips} current={parts.keyId} onPick={parts.setKey} swipe={phone} />
        <FoldCard title="Settings" value={parts.summary} open={parts.settingsOpen} onToggle={parts.setSettingsOpen}>
          <div className={t.settings}>
            {parts.keysBy}
            {parts.range}
            {parts.direction}
            {parts.options}
            {parts.alternates}
          </div>
        </FoldCard>
        {phone && playButton}
      </div>

      {parts.notices}

      <div className={t.withPanel}>
        <div ref={preview} className={t.preview} data-preview="" data-print-hide="" style={{ '--scale-zoom': fit.zoom } as CSSProperties}>
          <ScalePaper caption={parts.caption} staff={{ ...parts.staff, format: fit.format, onChartClick: parts.openPanel }} />
        </div>
        {sidePanel}
      </div>
      {/* What prints: the desktop's scale, as the PDF has it. */}
      <div className={t.printOnly} data-print-only="">
        <ScalePaper caption={parts.caption} staff={parts.staff} page />
      </div>

      {phone ? (
        <BottomSheet title="More" open={more} onClose={closeMore}>{moreItems}</BottomSheet>
      ) : (
        <TouchPopover anchor={moreButton} open={more} onClose={closeMore} title="More">{moreItems}</TouchPopover>
      )}
      {phone && (
        <BottomSheet title={fingeringTitle({ name: fingering.noteName, rest: false })} open={Boolean(sheetPanel)} onClose={fingering.close}>
          {sheetPanel}
        </BottomSheet>
      )}
    </div>
  );
}
