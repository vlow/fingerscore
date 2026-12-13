import { scalePdfModule } from '../../pdf/request';
import { intentProps } from '../../shell/lazy';
import { FingeringButton } from '../../ui/fingering/useFingeringPanel';
import { ScalePaper } from './ScalePaper';
import type { ScalesParts } from './scalesParts';
import s from '../Scales.module.css';

/** The desktop Scales page: the page bar, one control card, the notices and the scale on paper with the panel beside it. */
export default function DesktopScales({ parts }: { parts: ScalesParts }) {
  const { fingering, playMode, pdf } = parts;
  return (
    <div className={s.page}>
      {playMode.node}
      <div className={s.head} data-print-hide="">
        <h1 className={s.h1}>Scales with fingerings</h1>
        <div className={s.buttons}>
          <FingeringButton ref={fingering.buttonRef} open={fingering.wanted} onToggle={fingering.toggle} />
          <button ref={playMode.buttonRef} type="button" className={s.plain} {...playMode.intent}
            title="Show only the scale, full screen, with page turning and auto-scroll." onClick={playMode.enter}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 4h16v11H4z" /><path d="M12 15v5" /><path d="M8 20h8" />
            </svg>
            Play mode
          </button>
          <button type="button" className={s.primary} data-primary="" aria-disabled={pdf.busy} {...intentProps(scalePdfModule)} onClick={() => { if (!pdf.busy) pdf.download(); }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M7 10l5 5 5-5" /><path d="M12 15V3" />
            </svg>
            {pdf.busy ? 'Preparing PDF…' : 'Download PDF'}
          </button>
          <button type="button" className={s.plain} onClick={parts.print}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 9V3h12v6" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 14h12v7H6z" />
            </svg>
            Print
          </button>
        </div>
      </div>

      <div className={s.card} data-print-hide="">
        <div className={s.row}>
          {parts.instrument()}
          {parts.scaleType}
          {parts.range}
          {parts.direction}
        </div>
        {parts.keys}
        <div className={s.row}>{parts.options}</div>
        {parts.alternates}
      </div>

      {parts.notices}

      <div className={s.withPanel}>
        <div className={s.scroll}>
          <ScalePaper caption={parts.caption} staff={{ ...parts.staff, renderUnderChart: parts.renderUnderChart, onChartClick: parts.openPanel }} page />
        </div>
        {fingering.panel('panel')}
      </div>
    </div>
  );
}
