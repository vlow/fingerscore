import { rounded, upright, uprightFrame, type InstrumentModel, type ModelKey } from './model';
import { v3 } from './project';

/**
 * Xaphoon in C, about 42 cm: a straight, widening tube with a small flare at the foot. The mouthpiece is part of the
 * body, not a piece that comes off: the tube runs on into it in the same material, with no joint and no ligature, and
 * ends blunt and rounded, hardly narrower than the tube (owner, 2026-11-28, with a photo). Depth s runs down from
 * where the mouthpiece starts.
 *
 * Holes, in chart order: the top hole, then the thumb hole, the only hole on the back (the chart draws it offset to
 * the left, as it draws a recorder's thumb hole), then holes 3 to 9. The top hole and holes 3 to 9 face forward: eight
 * in a row, spaced as on the owner's photo: the top hole alone near the mouthpiece, a wide gap, four holes, a gap, a
 * close pair, and the last hole well above the foot. The left hand covers the top hole and holes 3 to 5, the right
 * hand holes 6 to 9 ("right little finger on hole 9", as the fingering notes say).
 *
 * Views: from the front, a little from the right, the eight front holes; from behind, the thumb hole.
 */

const TUBE_END = 330;
const MOUTH_LENGTH = 78;

const radius = (s: number): number => {
  if (s < 0) return 12.5;
  if (s < TUBE_END - 30) return 12 + (3.5 * s) / (TUBE_END - 30);
  return 15.5 + 6 * ((s - (TUBE_END - 30)) / 30) ** 2; // flare
};

const tube = upright(-8, TUBE_END, radius);
/** The mouthpiece: straight on from the tube's top, narrowing a little over its last third to a blunt, rounded end. */
const mouthRadius = (u: number): number => (u < 0.65 ? 12.5 : 12.5 - ((u - 0.65) / 0.35) ** 1.5 * 2);
const mouthpiece = rounded(u => v3(0, 4 + u * MOUTH_LENGTH, 0), mouthRadius, MOUTH_LENGTH);

const hole = (id: string, name: string, finger: string, s: number, angle: number, d: number): ModelKey =>
  ({ id, name, finger, shape: 'hole', w: d, h: d, layer: 'body', frame: uprightFrame(s, angle, radius(s), 0.3) });

// Measured on the photo along the tube and scaled to the model's length (mouthpiece end to foot).
const FRONT = [81, 108, 125, 152, 192, 209, 247];
const FINGERS = ['left middle', 'left ring', 'left little', 'right index', 'right middle', 'right ring', 'right little'];

const KEYS: ModelKey[] = [
  hole('h0', 'Top hole', 'left index', 27, 0, 8.5),
  hole('h1', 'Thumb hole', 'left thumb', 54, 180, 9),
  ...FRONT.map((s, i) => hole(`h${i + 2}`, `Hole ${i + 3}`, FINGERS[i], s, 0, 9.5)),
];

export const XAPHOON: InstrumentModel = {
  name: 'Xaphoon',
  views: [
    { id: 'front', label: 'Front', yaw: 80, elev: 10 },
    { id: 'back', label: 'Back', yaw: -100, elev: 10 },
  ],
  tilt: [-30, 0],
  distance: 1000,
  outline: [tube, mouthpiece],
  layers: [{
    id: 'body',
    anchor: v3(0, 0, 0),
    tubes: [tube, mouthpiece],
    rims: [{ c: v3(0, -TUBE_END, 0), n: v3(0, -1, 0), r: radius(TUBE_END) }],
  }],
  keys: KEYS,
};
