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

/**
 * The short name on a pressed key's tag: the hand's letter and the finger's name, as the keys by finger name it
 * ("L index", "R pinky", "L palm"); "R side" for a side key of the index finger.
 */
export function fingerTag(label: string): string | null {
  const hf = handAndFinger(label);
  if (hf === null) return null;
  const h = hf.hand === 'left' ? 'L' : 'R';
  return /,\s*side\b/.test(label) ? `${h} side` : `${h} ${hf.finger}`;
}
