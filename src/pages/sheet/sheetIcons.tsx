/** The sheet toolbars' icons, from the iPhone and iPad boards: 24-unit strokes, or a fill. */
export const Icon = ({ d, fill = false, size = 24 }: { d: string; fill?: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill={fill ? 'currentColor' : 'none'}
    stroke={fill ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

export const BACK = 'M15 18l-6-6 6-6';
export const PLAY = 'M7 4.5v15l12-7.5z';
export const STOP = 'M7 6h10v12H7z';
export const PLAY_MODE = 'M4 5h16v11H4zM9 20h6M12 16v4';
// The iPad toolbars' sidebar and inspector buttons.
export const SIDEBAR = 'M4 4h16v16H4zM9 4v16';
export const INSPECTOR = 'M4 4h16v16H4zM15 4v16';
// Show all's delete button on the Sheets home.
export const BIN = 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6';
