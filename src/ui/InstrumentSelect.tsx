import { FAMILIES, familyMembers } from '../domain/instruments';
import type { InstId } from '../domain/types';

interface Props {
  id: string;
  value: InstId;
  onChange(id: InstId): void;
  selectClass: string;
  /** The label's class: a visible field label, or for screen readers only. */
  labelClass: string;
}

/** "Instrument": a select over every instrument, grouped by family, with its label. */
export default function InstrumentSelect({ id, value, onChange, selectClass, labelClass }: Props) {
  return (
    <>
      <label htmlFor={id} className={labelClass}>Instrument</label>
      <select id={id} className={selectClass} value={value} onChange={e => onChange(e.target.value as InstId)}>
        {FAMILIES.map(f => (
          <optgroup key={f} label={f}>
            {familyMembers(f).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </optgroup>
        ))}
      </select>
    </>
  );
}
