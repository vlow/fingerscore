import type { FingeringsParts } from './fingeringsParts';
import s from '../Fingerings.module.css';

/** The desktop Fingerings page: the instrument bar, the range strip and the note's view with its picker and list. */
export default function DesktopFingerings({ parts }: { parts: FingeringsParts }) {
  return (
    <div className={s.page}>
      <div className={s.head}>
        <h1 className={s.h1}>Fingerings</h1>
        <div className={s.bar}>
          {parts.instrument(false)}
          {parts.settings}
        </div>
        {parts.nameBy && <div className={s.byBar}>{parts.nameBy}</div>}
      </div>

      {parts.noteRow}

      {parts.view({
        aboveChart: (
          <div className={s.pickNote} role="group" aria-labelledby="fingerings-note-title">
            <h2 id="fingerings-note-title" className={s.cardTitle}>{parts.noteHeading}</h2>
            {parts.staffPicker}
            <hr className={s.divider} />
          </div>
        ),
        belowChart: parts.alternates && (
          <div className={s.pickAlts}>
            <hr className={s.divider} />
            <h2 className={s.cardTitle}>Fingerings <span className={s.count}>{parts.alternateCount}</span></h2>
            {parts.alternates}
          </div>
        ),
      })}
    </div>
  );
}
