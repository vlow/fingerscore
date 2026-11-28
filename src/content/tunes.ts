// The "Start with a tune" row on the start page: public-domain melodies, one voice each, in public/demo.

export interface Tune {
  /** File name under /demo/. */
  file: string;
  title: string;
  /** Origin · metre. */
  meta: string;
  /** The first six notes at concert pitch, as treble staff steps: 0 is E4 on the bottom line, -2 is C4. */
  incipit: number[];
}

export const TUNES: Tune[] = [
  { file: 'Auld_Lang_Syne.abc', title: 'Auld Lang Syne', meta: 'Scottish · 4/4', incipit: [-2, 1, 1, 1, 3, 2] },
  { file: 'Greensleeves.abc', title: 'Greensleeves', meta: 'English · 6/8', incipit: [3, 5, 6, 7, 8, 7] },
  { file: 'Amazing_Grace.abc', title: 'Amazing Grace', meta: 'American · 3/4', incipit: [-1, 2, 4, 2, 4, 3] },
  { file: 'When_the_Saints.abc', title: 'When the Saints', meta: 'American · 4/4', incipit: [-2, 0, 1, 2, -2, 0] },
  { file: 'Ode_to_Joy.abc', title: 'Ode to Joy', meta: 'Beethoven · 4/4', incipit: [1, 1, 2, 3, 3, 2] },
];
