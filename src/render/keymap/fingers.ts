/**
 * Hands and fingers from a key's finger label ("left index", "right index, side", "left little"): the rows of the keys
 * by finger and the finger tags on the drawing (design 4.1).
 */

export const FINGERS = ['thumb', 'palm', 'index', 'middle', 'ring', 'pinky'] as const;
export type Finger = (typeof FINGERS)[number];

/** A key's hand and finger, from its label: "right index, side" → right, index. "little" is the pinky. */
export function handAndFinger(label: string): { hand: 'left' | 'right'; finger: Finger } | null {
  const [hand, word] = label.split(',')[0].trim().split(/\s+/);
  const finger = word === 'little' ? 'pinky' : word;
  if ((hand !== 'left' && hand !== 'right') || !FINGERS.includes(finger as Finger)) return null;
  return { hand, finger: finger as Finger };
}

/** The three middle fingers by number, as players count them: index 1, middle 2, ring 3. */
const NUMBERED: Partial<Record<Finger, string>> = { index: '1', middle: '2', ring: '3' };

/**
 * The short name on a pressed key's tag: L1–L3 and R1–R3 for the three middle fingers, as players count them, and
 * "L thumb", "L palm", "R pinky", "R side" (a side key of the index finger) for the others. Short, so the tags stay
 * clear of the keys they point at where the keys sit close together (the flute).
 */
export function fingerTag(label: string): string | null {
  const hf = handAndFinger(label);
  if (hf === null) return null;
  const h = hf.hand === 'left' ? 'L' : 'R';
  if (/,\s*side\b/.test(label)) return `${h} side`;
  const n = NUMBERED[hf.finger];
  return n === undefined ? `${h} ${hf.finger}` : `${h}${n}`;
}
