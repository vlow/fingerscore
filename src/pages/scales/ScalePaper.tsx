import { legend } from '../../domain/fingerings';
import { ScaleStaff, type ScaleStaffProps } from '../../render/ScaleStaff';
import { usePaper } from '../../shell/theme';
import s from '../Scales.module.css';

/**
 * The scale on paper: caption, staves and legend. On the page the staves carry the alternatives pills and the paper
 * is what prints; Play mode shows the same paper with the player's picks and no pills. The desktop's paper is 940 px
 * wide; `fill` makes it as wide as its box, with TOUCH_PAD at the sides (Play mode on a phone or a tablet).
 */
export function ScalePaper({ caption, staff, page = false, fill = false }: {
  caption: string; staff: ScaleStaffProps; page?: boolean; fill?: boolean;
}) {
  const { paper } = usePaper();
  return (
    <section aria-label="Scale" className={fill ? `${s.paper} ${s.paperFill}` : s.paper} data-print-scale={page ? '' : undefined}
      data-paper={paper}>
      <h2 className={s.caption}>{caption}</h2>
      <ScaleStaff {...staff} />
      <footer className={s.legend}>
        <span>{legend(staff.inst)}</span>
        <span>fingerscore.eu</span>
      </footer>
    </section>
  );
}
