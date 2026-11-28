import type { ModelKey, Shape } from '../../render/keymap/model';
import s from './FingeringView.module.css';

const HANDS = [{ id: 'left', title: 'Left hand' }, { id: 'right', title: 'Right hand' }] as const;
const FINGERS = ['thumb', 'palm', 'index', 'middle', 'ring', 'pinky'] as const;
type Finger = (typeof FINGERS)[number];

/** A key's hand and finger, from its label: "right index, side" → right, index. "little" is the pinky. */
export function handAndFinger(label: string): { hand: 'left' | 'right'; finger: Finger } | null {
  const [hand, word] = label.split(',')[0].trim().split(/\s+/);
  const finger = word === 'little' ? 'pinky' : word;
  if ((hand !== 'left' && hand !== 'right') || !FINGERS.includes(finger as Finger)) return null;
  return { hand, finger: finger as Finger };
}

/** The pill's icon follows the key's shape on the chart: round cups and holes, tall levers, a flat table. */
function iconClass(shape: Shape): string {
  if (shape === 'table') return s.iconFlat;
  if (shape === 'cup' || shape === 'small' || shape === 'hole' || shape === 'double' || shape === 'front') return s.iconRound;
  return s.iconTall;
}

/** How far a key is pressed, as the pill's accessible name says it. */
function pressText(value: number): string {
  if (value === 1) return ', pressed';
  return value > 0 ? ', half pressed' : '';
}

const capital = (word: string) => word[0].toUpperCase() + word.slice(1);

/**
 * Every key of the instrument by hand and finger (design 4.1, "Keys by finger"): one row per finger, each key as a
 * pill with its chart shape. Pressed keys are filled, a finger with work is bold, and the key pointed at anywhere is
 * marked here too. The pills are the keyboard's and screen readers' way to the keys: focus highlights, a click pins.
 */
export function KeysByFinger(p: {
  keys: ModelKey[]; pressed: ReadonlyMap<string, number>; shown: string | null; pinned: string | null;
  setActive(id: string | null): void; onPick(id: string): void;
}) {
  return (
    <div className={s.hands}>
      {HANDS.map(hand => {
        const keys = p.keys.filter(k => handAndFinger(k.finger)?.hand === hand.id);
        const count = keys.filter(k => p.pressed.has(k.id)).length;
        return (
          <section key={hand.id} className={s.hand} aria-label={hand.title}>
            <div className={s.handHead}>
              <svg className={hand.id === 'right' ? s.handIconRight : s.handIcon} viewBox="0 0 24 24" aria-hidden="true">
                <path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8a8 8 0 0 0 16 0v-2a2 2 0 0 0-4 0" />
              </svg>
              <h4 className={s.handTitle}>{hand.title}</h4>
              <span className={s.handCount}>{count} pressed</span>
            </div>
            {FINGERS.map(finger => {
              const row = keys.filter(k => handAndFinger(k.finger)?.finger === finger);
              if (row.length === 0) return null;
              const busy = row.some(k => p.pressed.has(k.id));
              return (
                <div key={finger} className={s.fingerRow}>
                  <span className={busy ? s.fingerBusy : s.fingerName}>{capital(finger)}</span>
                  <ul className={s.pills}>
                    {row.map(k => {
                      const value = p.pressed.get(k.id) ?? 0;
                      let state = 'open';
                      if (value === 1) state = 'pressed';
                      else if (value > 0) state = 'half';
                      return (
                        <li key={k.id}>
                          <button type="button" className={s.pill} data-state={state} data-shown={p.shown === k.id || undefined}
                            aria-pressed={p.pinned === k.id} title={k.finger}
                            onMouseEnter={() => p.setActive(k.id)} onMouseLeave={() => p.setActive(null)}
                            onFocus={() => p.setActive(k.id)} onBlur={() => p.setActive(null)} onClick={() => p.onPick(k.id)}>
                            <span className={`${s.icon} ${iconClass(k.shape)}`} aria-hidden="true" />
                            {k.name}<span className={s.srOnly}>{pressText(value)}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
