import { useRef, type KeyboardEvent } from 'react';
import { KeyHints } from './KeyCaps';
import { modeHints } from './shortcuts';
import s from './ModeSwitch.module.css';

export type Mode = 'view' | 'notes' | 'lyrics' | 'chords';

const MODES: { mode: Mode; name: string; hint: string }[] = [
  { mode: 'view', name: 'View', hint: 'Click a note to choose where playback starts, or its fingering chart to see it on the instrument.' },
  { mode: 'notes', name: 'Edit notes', hint: 'Click a note or rest, then change its pitch or length. Arrow keys work too.' },
  { mode: 'lyrics', name: 'Lyrics', hint: 'Click a note and type. Enter moves to the next note.' },
  { mode: 'chords', name: 'Chords', hint: 'Click a note or rest and type a chord, for example Am7 or F♯m7♭5.' },
];

/**
 * The editing mode (design 4.2): a segmented control with one line of hint below. A radio group:
 * one tab stop, arrow keys move the choice and the focus. onMode says whether the choice came from a click.
 * On a device with a keyboard (keys set) the hint names the mode's most useful keys instead.
 * `editOnly` leaves View out: the tablet's Edit button and Done enter and leave Edit (design 6.4).
 */
export function ModeSwitch(p: {
  mode: Mode; onMode(m: Mode, byClick: boolean): void; onIntent?(m: Mode): void; keys?: { apple: boolean }; editOnly?: boolean;
}): JSX.Element {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const modes = p.editOnly ? MODES.filter(m => m.mode !== 'view') : MODES;
  const at = Math.max(0, modes.findIndex(m => m.mode === p.mode));

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (step === 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const k = (at + step + modes.length) % modes.length;
    p.onMode(modes[k].mode, false);
    refs.current[k]?.focus();
  }

  return (
    <div className={s.wrap}>
      {/* Roving tabindex: the checked radio is the one Tab stop, so the group itself takes no focus. */}
      <div role="radiogroup" aria-label="Mode" className={s.group} onKeyDown={onKey} // NOSONAR typescript:S6852
      >
        {modes.map((m, k) => (
          <button key={m.mode} ref={el => { refs.current[k] = el; }} type="button" role="radio" className={s.option}
            aria-checked={m.mode === p.mode} tabIndex={m.mode === p.mode ? 0 : -1} onClick={() => p.onMode(m.mode, true)}
            onPointerEnter={() => p.onIntent?.(m.mode)} onFocus={() => p.onIntent?.(m.mode)}>
            {m.name}
          </button>
        ))}
      </div>
      <p className={s.hint}>{p.keys ? <KeyHints hints={modeHints(p.mode)} apple={p.keys.apple} /> : modes[at].hint}</p>
    </div>
  );
}
