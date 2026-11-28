import type { Family } from '../domain/instruments';

/** Line drawings of each family, 48 × 48; tone holes are round dots. */
const BODY: Record<Family, { rotate: boolean; paths: [string, number][]; filled?: string }> = {
  // Side view of the alto in src/render/keymap/saxModel.ts, tubes widened to read at icon size: body, bow and bell
  // as one outline, the neck bending back to the mouthpiece, and the pearls on the body. The path is already tilted
  // 45° like the others, so the whole instrument fits the square.
  Saxophone: {
    rotate: false,
    paths: [['M15.9 11.4L17 12.4L18.1 13.3L19.2 14.3L20.3 15.3L21.4 16.3L22.5 17.2L23.6 18.2L24.7 19.2L25.9 20.2L27 21.1L28.1 22.1L29.2 23.1L30.3 24L31.4 25L32.5 26L33.6 27L34.7 27.9L35.8 28.9L36.9 29.9L38 30.8L38.1 31L38.2 31L38.3 31.1L38.4 31.2L38.6 31.2L38.7 31.2L38.9 31.2L39 31.1L39.2 31L39.3 30.8L39.4 30.7L39.4 30.5L39.4 30.3L39.4 30.1L39.4 29.9L39.1 29.6L38.7 29.1L38.1 28.6L37.6 28L37 27.4L36.5 26.8L36 26.2L35.4 25.6L34.9 25L34.4 24.4L34 23.7L33.5 23.1L33 22.4L32.6 21.7L32.1 21.1L31.6 20.4L31.1 19.8L30.5 19.1L29.8 18.6L29 18L28.2 17.6L37 13.1L36.8 14.1L36.7 14.9L36.8 15.7L36.9 16.4L37.2 17.1L37.5 17.8L37.9 18.4L38.2 19L38.6 19.6L39 20.2L39.4 20.7L39.8 21.3L40.2 21.9L40.6 22.4L41 23L41.5 23.5L41.9 24L42.4 24.6L42.8 25.1L43.4 25.7L44.2 26.6L44.9 27.8L45.3 29.1L45.5 30.5L45.4 31.9L45 33.2L44.4 34.5L43.5 35.6L42.5 36.5L41.2 37.3L39.9 37.7L38.4 37.9L37 37.8L35.6 37.4L34.2 36.8L33.2 35.9L32.1 34.7L31.1 33.6L30.1 32.5L29.2 31.4L28.2 30.3L27.2 29.2L26.3 28.1L25.3 27L24.3 25.9L23.3 24.8L22.4 23.6L21.4 22.5L20.4 21.4L19.4 20.3L18.5 19.2L17.5 18.1L16.5 17L15.5 15.9L14.6 14.8L13.6 13.7z', 1.6], ['M14.7 12.5L14.1 11.9L13.3 11.4L12.6 10.9L11.8 10.5L11 10.3L10.2 10.1L9.4 10.1L8.6 10.2L7.8 10.5L7 10.9L6.2 11.4L5.4 12.2L2.5 15.5', 2.2], ['M20.1 17.5h0', 2.4], ['M23.3 20.6h0', 2.4], ['M26.9 24.1h0', 2.4], ['M30.1 27.2h0', 2.4]],
  },
  Clarinet: {
    rotate: true,
    paths: [['M24 2.5v6.5', 4], ['M21.8 9h4.4v27.5h-4.4z', 2], ['M21.8 36.5l-3 7h10.4l-3-7', 2],
      ['M24 15h0', 2.2], ['M24 20h0', 2.2], ['M24 25h0', 2.2], ['M24 30.5h0', 2.2]],
  },
  Flute: {
    rotate: true,
    paths: [['M22.6 1.5h2.8v45h-2.8z', 1.8], ['M24 6.5h0', 3],
      ['M24 20h0', 2.2], ['M24 24.5h0', 2.2], ['M24 29h0', 2.2], ['M24 34.5h0', 2.2], ['M24 39h0', 2.2]],
  },
  Xaphoon: {
    rotate: true,
    filled: 'M21.6 6.5h4.8l-.6 8h-3.6z',
    paths: [['M21.4 14.5h5.2v20h-5.2z', 2], ['M21.4 34.5l-2.8 6.5h10.8l-2.8-6.5', 2],
      ['M24 19.5h0', 2.4], ['M24 24.5h0', 2.4], ['M24 29.5h0', 2.4]],
  },
  Recorder: {
    rotate: true,
    paths: [['M21 15V7a3 3 0 0 1 6 0v8z', 2], ['M22.6 9.5h2.8', 1.6], ['M21.3 15h5.4l-.5 22h-4.4z', 2], ['M21.8 37h4.4l.8 6.5h-6z', 2],
      ['M24 20h0', 2.2], ['M24 24.5h0', 2.2], ['M24 29h0', 2.2], ['M24 33.5h0', 2.2]],
  },
};

export default function FamilyIcon({ family, size = 30 }: { family: Family; size?: number }) {
  const b = BODY[family];
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true"
      fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <g transform={b.rotate ? 'rotate(-45 24 24)' : undefined}>
        {b.filled && <path d={b.filled} fill="currentColor" strokeWidth={1.4} />}
        {b.paths.map(([d, w]) => <path key={d} d={d} strokeWidth={w} />)}
      </g>
    </svg>
  );
}
