import {
  FAMILIES, familyDefault, familyMembers, familySubline, inst, rangeAndReading, shortName,
} from '../domain/instruments';
import type { InstId } from '../domain/types';
import FamilyIcon from './FamilyIcon';
import s from './InstrumentPicker.module.css';

interface Props {
  value: InstId;
  onChange(id: InstId): void;
  /** The id of the heading that names the picker. */
  labelledBy: string;
}

/** "Soprano B♭" → ["Soprano", "B♭"]. */
function splitKey(id: InstId): [string, string] {
  const name = shortName(id);
  const cut = name.lastIndexOf(' ');
  return [name.slice(0, cut), name.slice(cut + 1)];
}

/** Step 1 of the start page: the families in a column, the types of the chosen one beside it. */
export default function InstrumentPicker({ value, onChange, labelledBy }: Props) {
  const current = inst(value);
  const family = current.group;
  return (
    <div className={s.picker}>
      <div role="radiogroup" aria-labelledby={labelledBy} className={s.families}>
        {FAMILIES.map(f => {
          const on = f === family;
          return (
            <button
              key={f} type="button" role="radio" aria-checked={on}
              className={s.family}
              onClick={() => { if (!on) onChange(familyDefault(f)); }}
            >
              <FamilyIcon family={f} />
              <span className={s.familyName}>{f}</span>
              <span className={s.familySub}>{familySubline(f)}</span>
            </button>
          );
        })}
      </div>
      <div className={s.typeColumn}>
        <div role="radiogroup" aria-label={`${family} type`} className={s.types}>
          {familyMembers(family).map(m => {
            const [name, key] = splitKey(m.id);
            return (
              <button
                key={m.id} type="button" role="radio" aria-checked={m.id === value}
                aria-label={`${name} in ${key}`} className={s.type}
                onClick={() => onChange(m.id)}
              >
                {name} <span className={s.typeKey}>({key})</span>
              </button>
            );
          })}
        </div>
        <span className={s.note}>{rangeAndReading(current)}</span>
      </div>
    </div>
  );
}
