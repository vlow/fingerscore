import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useSidebar } from '../../shell/frame/sidebar';
import FoldCard from '../../ui/touch/FoldCard';
import SwipeRow from '../../ui/touch/SwipeRow';
import { InstrumentMenu, TitleMenu } from '../../ui/touch/TabletPage';
import { Segmented } from '../../ui/Segmented';
import type { FingeringsParts } from './fingeringsParts';
import s from '../Fingerings.module.css';
import sr from '../../styles/srOnly.module.css';
import p from '../../ui/touch/TabletPage.module.css';
import w from '../../ui/touch/SwipeRow.module.css';
import t from './TouchFingerings.module.css';

/** The note's fingerings under their heading, as the desktop's left column has them; null when it has none. */
function Alternates({ parts }: { parts: FingeringsParts }) {
  if (parts.alternates === null) return null;
  return (
    <div className={s.pickAlts}>
      <h2 className={s.cardTitle}>Fingerings <span className={s.count}>{parts.alternateCount}</span></h2>
      {parts.alternates}
    </div>
  );
}

/**
 * The card's width in which the chart, both views of the instrument with their labels, and the 300 px column fit side by
 * side: an iPad in landscape, not in portrait.
 */
const BOTH_VIEWS_MIN = 880;

/** Whether `el` is at least `min` px wide; true while it is not measured (0 px, as in jsdom). */
function useWideEnough(el: RefObject<HTMLElement | null>, min: number): boolean {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const node = el.current;
    if (!node) return undefined;
    setWidth(node.clientWidth);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => setWidth(node.clientWidth));
    observer.observe(node);
    return () => observer.disconnect();
  }, [el]);
  return width === 0 || width >= min;
}

/**
 * The view of the instrument shown when one shows at a time, as in the Note sheet: the first until another is chosen,
 * and the first again when the instrument's views change.
 */
function useChosenView(views: FingeringsParts['views']): [string, (id: string) => void] {
  const ids = views.map(v => v.id).join(' ');
  const [chosen, setChosen] = useState({ ids, id: views[0].id });
  const view = chosen.ids === ids ? chosen.id : views[0].id;
  return [view, id => setChosen({ ids, id })];
}

/**
 * The note row (design 6.1, 6.3): the whole range as chips in a row that swipes, as Scales' rows do, under the heading
 * Note; on the phone out to the screen's edges. A dot marks a note with more than one fingering; a note above the normal range is shaded.
 */
function NoteRow({ range, phone }: { range: FingeringsParts['range']; phone: boolean }) {
  return (
    <SwipeRow label="Note" heading hint="a dot marks notes with more than one fingering" bleed={phone} current={range.current}>
      {range.notes.map(n => {
        const multi = range.multi(n);
        const ext = range.extended(n);
        const name = range.name(n);
        let label = name;
        if (multi) label += ', more than one fingering';
        if (ext) label += ', extended';
        return (
          <button key={n} type="button" className={ext ? `${w.chip} ${t.extended}` : w.chip} aria-pressed={n === range.current}
            aria-label={label} onClick={() => range.pick(n)}>
            <span>{name}</span>
            <span className={multi ? t.dot : t.noDot} aria-hidden="true" />
          </button>
        );
      })}
    </SwipeRow>
  );
}

/** The tablet's toolbar (design 6.3), as Scales has it: the sidebar button, and the title with the instrument menu under it. */
function Toolbar({ parts }: { parts: FingeringsParts }) {
  const sidebar = useSidebar();
  return (
    <header className={p.top} data-print-hide="">
      <div role="group" aria-label="Fingerings tools" className={p.toolbar}>
        <button type="button" className={p.icon} aria-label="Sidebar" aria-expanded={sidebar.open} onClick={sidebar.toggle}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
            strokeLinejoin="round" aria-hidden="true">
            <path d="M4 4h16v16H4zM9 4v16" />
          </svg>
        </button>
        {/* The page's heading names it for screen readers; the instrument under the title is a menu. */}
        <TitleMenu title="Fingerings" name={parts.instrumentName} menu={c => parts.instrument(true, c)} />
      </div>
    </header>
  );
}

/**
 * The Fingerings page on a phone or a tablet (design 6): the instrument menu, the note row that swipes, the settings
 * folded into one line, and the note's fingering. The tablet has its own toolbar with the instrument menu under the
 * title, as Scales has; the phone has the menu under the frame's large title. The phone shows the note's fingerings under the chart and Keys by finger folded; it has
 * no staff picker, the note row replaces it. The tablet puts the staff picker, the fingerings and Keys by finger in a
 * column beside the chart and the drawing. The drawing shows one view of the instrument at a time, with a switch above
 * it, on the phone and wherever both views do not fit beside the column.
 */
export default function TouchFingerings({ parts, phone }: { parts: FingeringsParts; phone: boolean }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [view, setView] = useChosenView(parts.views);
  const hasSettings = Boolean(parts.nameBy || parts.settings);

  const card = useRef<HTMLDivElement>(null);
  const oneView = !useWideEnough(card, BOTH_VIEWS_MIN) || phone;

  const tabletColumn = (
    <>
      <div className={s.pickNote} role="group" aria-labelledby="fingerings-note-title">
        <h2 id="fingerings-note-title" className={s.cardTitle}>{parts.noteHeading}</h2>
        {parts.staffPicker}
      </div>
      <Alternates parts={parts} />
    </>
  );
  const layout = phone
    ? { foldKeys: true, beforeKeys: <Alternates parts={parts} /> }
    : { keysBeside: true, beforeKeys: tabletColumn };

  const settings = hasSettings && (
    <FoldCard title="Settings" value={parts.summary} open={settingsOpen} onToggle={setSettingsOpen}>
      <div className={t.settings}>
        {parts.nameBy}
        {parts.settings}
      </div>
    </FoldCard>
  );
  const fingering = (
    <div ref={card} className={t.view}>
      {oneView && parts.views.length > 1 && (
        <Segmented<string> label="Side of the instrument" value={view} onChange={setView}
          options={parts.views.map(v => ({ value: v.id, content: v.label }))} />
      )}
      {parts.view({ ...layout, onlyView: oneView ? view : undefined })}
    </div>
  );

  const column = (
    <>
      <NoteRow range={parts.range} phone={phone} />
      {settings}
      {fingering}
    </>
  );
  if (!phone) {
    return (
      <div className={p.page}>
        <h1 className={sr.srOnly}>Fingerings</h1>
        <Toolbar parts={parts} />
        <div className={t.column}>{column}</div>
      </div>
    );
  }
  return (
    <div className={t.page}>
      {/* The frame shows "Fingerings" large: the heading stays for screen readers only. */}
      <h1 className={sr.srOnly}>Fingerings</h1>
      <div className={t.top}>
        <InstrumentMenu name={parts.instrumentName} menu={c => parts.instrument(true, c)} large />
      </div>
      {column}
    </div>
  );
}
