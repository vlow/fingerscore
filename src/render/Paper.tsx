import { Fragment, useEffect, useId, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import type { Derived } from '../domain/derive';
import type { Doc } from '../domain/types';
import { usePaper } from '../shell/theme';
import { ChartDefs } from './FingeringChart';
import { DESKTOP_FORMAT, SHEET, type SheetLayout } from './layout';
import type { BandForce } from './sheetLayout';
import styles from './Paper.module.css';
import { chartedOptions, SystemView, tieSegments, type UnderChart } from './SystemView';

export interface PaperProps {
  doc: Doc; derived: Derived; layout: SheetLayout;
  playingId: string | null;
  /** The selected event (SheetPage UI state); clicking an event reports it, clicking it again reports null. */
  selectedId?: string | null; onSelect?(id: string | null): void;
  /** A click on a note's fingering chart; see SystemView. */
  onChartClick?(id: string): void;
  onTitle?(title: string): void; onSubtitle?(subtitle: string): void;
  /** Play mode: the headings are plain text and nothing on the paper can be clicked, selected or edited. */
  readOnly?: boolean;
  renderUnderChart?: UnderChart;   // slot for the alt-fingering pill (Task 20)
  /**
   * Bands drawn although their Show toggle is off (Lyrics and Chords mode); display only, not printed. The same value goes
   * to `layoutSheet`, which stacks the band even where the sheet has nothing to draw in it.
   */
  forceShow?: BandForce;
  /** HTML directly below system i (the editing panels); not printed. */
  renderUnderSystem?(systemIndex: number): ReactNode;
  /** A touch layout: narrower padding, the paper as wide as its column. */
  touch?: boolean;
  /** Scales the systems (not the heading) to fit the column; see `zoom` in CSS. */
  zoom?: number;
  /**
   * Draws the first systems at once and the rest a few at a time after the next frames, so a long sheet shows its
   * first lines as soon as a short one does (the touch layouts' sheet page, design 8). The systems not drawn yet hold
   * their place at their height, so the page is as tall as the whole sheet and a scroll to any line stays right.
   */
  progressive?: boolean;
}

/** Systems drawn at once with `progressive`: more than a phone or a tablet shows on its first screen. */
export const FIRST_SYSTEMS = 4;
/** Systems drawn after each frame that follows, until the sheet is whole. */
const MORE_SYSTEMS = 12;

/** How many systems to draw: all, or with `progressive` a number that grows after each frame until it reaches `total`. */
function useDrawnSystems(total: number, progressive: boolean): number {
  const [drawn, setDrawn] = useState(progressive ? FIRST_SYSTEMS : Infinity);
  useEffect(() => {
    if (drawn >= total) return;
    // After the next frame has been painted: the frame callback runs before the paint, the timer after it.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => { timer = setTimeout(() => setDrawn(n => n + MORE_SYSTEMS), 0); });
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  }, [drawn, total]);
  return drawn;
}

/** The printed sheet: editable heading, tempo and key line, systems, legend. */
export function Paper(p: PaperProps): JSX.Element {
  const { doc, derived, layout } = p;
  const { paper } = usePaper();
  const ties = useMemo(() => tieSegments(derived, layout), [derived, layout]);
  const forcedLyrics = !!p.forceShow?.lyrics && !doc.show.lyrics;
  const forcedChords = !!p.forceShow?.chords && !doc.show.chords;
  const show = useMemo(
    () => (forcedLyrics || forcedChords ? { ...doc.show, lyrics: doc.show.lyrics || forcedLyrics, chords: doc.show.chords || forcedChords } : doc.show),
    [doc.show, forcedLyrics, forcedChords],
  );
  // Every system's charts are drawn once here and placed with <use>; ids must be unique on the page, and may not hold colons.
  const chartPrefix = `fc${useId().replace(/:/g, '')}`;
  const charts = useMemo(() => chartedOptions(derived, layout.systems, show), [derived, layout, show]);
  // Desktop sets nothing, so the CSS fallbacks (940px, 860px) apply.
  const { systemWidth } = layout.format;
  const widths = systemWidth === DESKTOP_FORMAT.systemWidth
    ? undefined
    : { '--system-w': `${systemWidth}px`, '--paper-w': `${systemWidth + 2 * SHEET.pad}px` } as CSSProperties;
  const drawn = useDrawnSystems(layout.systems.length, !!p.progressive);
  const systems = layout.systems.map(s => {
    // Not drawn yet: an empty box of the system's size holds its place.
    if (s.index >= drawn) return <div key={s.index} className={styles.system} style={{ height: s.height }} data-pending="" />;
    const under = p.readOnly ? null : p.renderUnderSystem?.(s.index);
    return (
      <Fragment key={s.index}>
        <SystemView doc={doc} show={show} derived={derived} system={s} beams={layout.beams} tuplets={layout.tuplets} ties={ties[s.index]}
          systemWidth={systemWidth}
          playingId={p.playingId} selectedId={p.readOnly ? null : p.selectedId ?? null} onSelect={p.onSelect} readOnly={p.readOnly} lastSystem={s.index === layout.systems.length - 1}
          renderUnderChart={p.readOnly ? undefined : p.renderUnderChart} onChartClick={p.readOnly ? undefined : p.onChartClick} chartPrefix={chartPrefix} />
        {under != null && under !== false && (
          // The panels under a system stay at 1:1 in a zoomed paper, so their controls keep their size.
          <div className={styles.underSystem} data-under-system="" data-print-hide="" style={p.zoom ? { zoom: 1 / p.zoom } : undefined}>{under}</div>
        )}
      </Fragment>
    );
  });
  return (
    <article className={`paper ${styles.paper}${p.touch ? ` ${styles.paperTouch}` : ''}`} style={widths} data-testid="paper" data-paper={paper}
      data-complete={drawn >= layout.systems.length ? '' : undefined}
      data-forced-lyrics={forcedLyrics ? '' : undefined} data-forced-chords={forcedChords ? '' : undefined}>
      {p.readOnly ? (
        <header className={styles.heading}>
          <h1 className={`${styles.h1} ${styles.plain} ${styles.title}`}>{doc.title}</h1>
          {doc.subtitle.trim() !== '' && <div data-subtitle="" className={`${styles.plain} ${styles.plainSubtitle}`}>{doc.subtitle}</div>}
        </header>
      ) : (
      <header className={styles.heading}>
        <h1 className={styles.h1}>
          <input className={`${styles.ttl} ${styles.title}`} data-print-plain="" type="text" aria-label="Sheet title" value={doc.title}
            placeholder="Add a title" onChange={e => p.onTitle?.(e.target.value)} />
        </h1>
        <input className={`${styles.ttl} ${styles.subtitle}`} data-print-plain="" type="text" aria-label="Sheet subtitle" value={doc.subtitle}
          placeholder="Add a subtitle (composer, arranger…)" onChange={e => p.onSubtitle?.(e.target.value)} />
      </header>
      )}
      <div className={styles.meta}>
        <span>♩ = {doc.tempo}</span>
        <span>{derived.inst.name} · {derived.headerKeys}</span>
      </div>
      <svg className={styles.chartDefs} data-chart-defs="" width={0} height={0} aria-hidden="true">
        <ChartDefs prefix={chartPrefix} kind={derived.inst.kind} style={doc.chartStyle} options={charts} />
      </svg>
      {p.zoom === undefined ? systems : <div data-systems="" style={{ zoom: p.zoom }}>{systems}</div>}
      <footer className={styles.legend}>
        <span>{derived.legend}</span>
        <span>fingerscore.eu</span>
      </footer>
    </article>
  );
}
