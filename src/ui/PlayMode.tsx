import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import {
  READ_AT, ZOOM, clampTempo, edgeTarget, fitZoom, fullLineBeats, leadIn, pageCount, pageNumber, scrollSpeed, shownZoom, speedLabel, stepZoom,
  systemAt, tempoRange, maxTouchZoom, touchFormat, touchPaperWidth, turnTarget, zoomBelow, type PlayLine,
} from '../domain/playMode';
import { DESKTOP_FORMAT, type LineFormat, type SheetLayout } from '../render/layout';
import { isTouchLayout, useFormFactor, type FormFactor } from '../shell/formFactor';
import { systemTopOf, topBar } from '../render/readingPosition';
import type { TimeSig } from '../domain/types';
import { createMetronome, type Metronome } from '../audio/metronome';
import { listEntries } from '../state/library';
import { defaultZoom, readHideTouchCard, readStoredZoom, writePlayModePrefs } from '../state/playModePrefs';
import { readPlayTempo, writePlayTempo } from '../state/playTempos';
import { KeyCaps } from './KeyCaps';
import PaperChoice from './PaperChoice';
import { GROUPS, isApple, keysOf } from './shortcuts';
import { useHasKeyboard } from './useHasKeyboard';
import s from './PlayMode.module.css';

/**
 * What Play mode shows for a line format: the content (`node`), its `lines`, and the sheet's `layout`, which keeps the
 * reading position when the format changes.
 */
export interface PlayContent { node: ReactNode; lines: PlayLine[]; layout?: SheetLayout }

/**
 * What Play mode shows (`children`, read-only, as wide as the paper) and how auto-scroll paces it: one entry of `lines`
 * per element marked `data-play-line` in the content, top to bottom, and the tempo the beats count at. A sheet passes
 * a function instead, which lays the content out in the line format Play mode asks for and returns it with its lines.
 * `sig` (the key's accidentals) sets how far a touch layout can zoom in. `tempo` and `timeSig` also set where Play
 * mode's own tempo starts and how the metronome counts. With `sheetId` (the
 * open sheet's library id, or null while it is not saved) Play mode remembers its tempo for that sheet; without it,
 * the tempo starts at `tempo` every time.
 */
type Props = { tempo: number; timeSig: TimeSig; sig?: number; sheetId?: string | null; onExit(): void }
  & ({ lines: PlayLine[]; children: ReactNode } | { lines?: undefined; children: (format: LineFormat) => PlayContent });

const PLAY_KEYS = GROUPS.find(g => g.id === 'play')?.rows ?? [];

/** The Play mode keys in a card over the sheet, large enough to read from a music stand. Not modal: the keys keep working. */
function KeysCard({ onClose }: { onClose(): void }): JSX.Element {
  const apple = useMemo(isApple, []);
  return (
    <div role="dialog" aria-label="Play mode keys" className={s.keysCard}>
      <div className={s.keysHead}>
        <h2 className={s.keysTitle}>Play mode keys</h2>
        <button type="button" className={s.keysClose} aria-label="Close" title="Close (? or Esc)" onClick={onClose}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
      <ul className={s.keysRows}>
        {PLAY_KEYS.map(r => (
          <li key={r.id} className={s.keysRow}><span>{r.label}</span><KeyCaps parts={keysOf(r, apple)} apple={apple} size="lg" /></li>
        ))}
      </ul>
      <p className={s.keysNote}>= works as +, so no Shift is needed on US keyboards. A page-turn pedal sends Page Up and Page Down: it works out of the box.</p>
    </div>
  );
}

/** What a tap does in touch Play mode, in the keys card's design, from where the finger lands to what it does. */
const TOUCH_ROWS = [
  { does: 'Previous page', where: 'Tap the left side' },
  { does: 'Next page', where: 'Tap the right side' },
  { does: 'Controls and Exit', where: 'Tap the middle' },
  { does: 'Scroll', where: 'Swipe up or down' },
] as const;

/**
 * How to play from a phone or a tablet, in a card over the sheet: shown when touch Play mode opens, unless the player
 * turned that off here, and from the ? button where no keyboard is known. A tap anywhere, the card included, closes it
 * and does nothing else: a layer over the whole screen takes the tap, and the card lets taps through to it but for its
 * close button and its checkbox.
 */
function TouchCard({ onClose }: { onClose(): void }): JSX.Element {
  const [hide, setHide] = useState(readHideTouchCard);
  const changeHide = (on: boolean) => { setHide(on); writePlayModePrefs({ hideTouchCard: on }); };
  return (
    <>
      <button type="button" className={s.veil} aria-label="Start playing" onClick={onClose} />
      <div role="dialog" aria-label="How to use Play mode" className={`${s.keysCard} ${s.touchCard}`}>
        <div className={s.keysHead}>
          <h2 className={s.keysTitle}>Play mode</h2>
          <button type="button" className={s.keysClose} aria-label="Close" onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <ul className={s.keysRows}>
          {TOUCH_ROWS.map(r => (
            <li key={r.does} className={s.keysRow}><span>{r.does}</span><span className={s.gesture}>{r.where}</span></li>
          ))}
        </ul>
        <p className={s.keysNote}>A page-turn pedal works too. Tap anywhere to start.</p>
        <label className={s.cardOption}>
          <input type="checkbox" checked={hide} onChange={e => changeHide(e.target.checked)} />
          <span>Don&apos;t show this when Play mode opens. <span className={s.cardOptionNote}>Tap the middle, then ?, to see it again.</span></span>
        </label>
      </div>
    </>
  );
}

/** The scroll has reached the end when less than this many pixels are left. */
const END_SLACK = 2;
/** A smooth page turn is over after this long at the latest, whatever became of it. */
const TURN_MS = 1000;
/** A tap on the outer part of the screen on either side turns the page: this share of the width on each side. */
const EDGE: Record<FormFactor, number> = { desktop: 0.12, phone: 1 / 3, tabletPortrait: 0.25, tabletLandscape: 0.25 };

/** The share of the screen's width that turns the page at each edge; between the two lies the middle zone. */
export function edgeOf(f: FormFactor): number {
  return EDGE[f];
}

/** The lines of a node child given none: one array, so the content does not change on every render. */
const NO_LINES: PlayLine[] = [];
/** The longest time one frame of auto-scroll counts for: frames stop while the tab is hidden, and the sheet must not jump on return. */
const MAX_FRAME_MS = 100;
/** Keys a range input needs for itself; every other key works from the slider as from anywhere. */
const SLIDER_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']);

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Keeps the screen on while mounted, where the browser can; a refusal is not an error. */
function useWakeLock(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const request = () => {
      if (!('wakeLock' in navigator) || lock !== null) return;
      void (async () => {
        try {
          const got = await navigator.wakeLock.request('screen');
          if (gone) { void got.release().catch(() => {}); return; }
          lock = got;
          // The browser lets go of the lock when the tab is hidden; ask again when it is back.
          got.addEventListener?.('release', () => { if (lock === got) lock = null; });
        } catch {
          // a refusal, or an old or locked-down browser: the screen dims as usual
        }
      })();
    };
    const onVisible = () => { if (document.visibilityState === 'visible') request(); };
    request();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', onVisible);
      const held = lock;
      lock = null;
      try { void held?.release().catch(() => {}); } catch { /* already released */ }
    };
  }, []);
}

/**
 * Play mode (SPEC §11a): the music alone on the whole screen, for playing from it: a sheet, or a scale. Pages turn with the toolbar,
 * the screen edges, the arrow keys, Page Up/Down and Space (a page-turner pedal sends those); the sheet can scroll
 * by itself at the speed of the music. Nothing here changes the document.
 */
export default function PlayMode({ lines: givenLines, tempo, timeSig, sig = 0, sheetId, children, onExit }: Props): JSX.Element {
  // Phone and tablet: the toolbar shows on a tap in the middle zone (or Tab), and the line format follows the zoom.
  const formFactor = useFormFactor();
  // The zoom the player set (null: none, so the form factor's default applies, also after the window changes it).
  const [stored, setStored] = useState(readStoredZoom);
  const chosen = stored ?? defaultZoom(formFactor);
  const touch = isTouchLayout(formFactor);
  // The keys card and its button show where a keyboard is known: always on the desktop, on a tablet or phone once a key was pressed.
  const hasKeyboard = useHasKeyboard();
  const keysCard = !touch || hasKeyboard;
  const [controlsOn, setControlsOn] = useState(false);
  const showControls = !touch || controlsOn;
  // Play mode's own tempo for this sheet: it paces the scroll and the metronome. The sheet's tempo stays as it is.
  const [bpm, setBpm] = useState(() => clampTempo(sheetId === undefined ? null : readPlayTempo(sheetId), tempo));
  const range = tempoRange(tempo);
  const [clicking, setClicking] = useState(false);
  const metronome = useRef<Metronome | null>(null);
  const [auto, setAuto] = useState(false);
  const [help, setHelp] = useState(false);
  // Touch: the card that says what a tap does, shown when Play mode opens and from the ? button without a keyboard.
  const [touchCard, setTouchCard] = useState(() => touch && !readHideTouchCard());
  const [page, setPage] = useState({ n: 1, of: 1 });
  // The scroller's width, read when the window or the scroller changes size; 0 while it is not known.
  const [width, setWidth] = useState(0);
  // On touch the music is laid out again in the format its zoom fits: a function child (a sheet, a scale) takes the
  // format; a node child keeps its width.
  const fitsFormat = touch && typeof children === 'function';
  // On touch the paper fills the width and the zoom sets the size, up to the largest at which one bar still fits.
  // Elsewhere the paper is never wider than the screen: the chosen zoom is kept, a narrow screen shows less of it.
  const fit = fitZoom(width);
  const touchMax = maxTouchZoom(width, sig);
  const zoom = fitsFormat ? Math.min(chosen, touchMax) : shownZoom(chosen, fit);
  const canGrow = fitsFormat ? zoom < touchMax : chosen < ZOOM.max && chosen < fit;
  const canShrink = zoom > ZOOM.min;
  // The format holds the bars that fit. One object per size.
  const { systemWidth, maxBars } = touchFormat(width, zoom);
  const touchLine = useMemo<LineFormat>(() => ({ systemWidth, maxBars }), [systemWidth, maxBars]);
  const format = fitsFormat ? touchLine : DESKTOP_FORMAT;
  const content = useMemo<PlayContent>(
    () => (typeof children === 'function' ? children(format) : { node: children, lines: givenLines ?? NO_LINES }),
    [children, format, givenLines],
  );
  const { lines: playLines, layout } = content;
  const regionRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const beats = useMemo(() => playLines.map(l => l.beats), [playLines]);
  // The running scroll reads its pace here, so the slider, the zoom and the tempo apply without a restart.
  const pace = useRef({ lines: playLines, bpm, zoom });
  pace.current = { lines: playLines, bpm, zoom };
  // Where the lines are in the scrolled content: the top of the first one and the distance to the next.
  const lines = useRef({ firstTop: 0, pitch: 0 });
  // Auto-scroll waits while the music comes down from the top of the screen to the reading line: how far it has
  // come (CSS pixels), and the seconds left for the readout.
  const travelled = useRef(0);
  const [startsIn, setStartsIn] = useState<number | null>(null);

  useWakeLock();

  const changeZoom = (next: number) => {
    if (next === chosen) return;
    setStored(next);
    writePlayModePrefs({ zoom: next });
  };

  function changeTempo(next: number) {
    setBpm(next);
    if (sheetId !== undefined) writePlayTempo(sheetId, next, new Set(listEntries().map(e => e.id)));
    metronome.current?.setTempo(next);
  }

  function toggleMetronome() {
    metronome.current ??= createMetronome();
    const m = metronome.current;
    if (m.running) m.stop();
    else m.start(bpm, timeSig);
    setClicking(m.running);
  }

  // The metronome falls silent with Play mode, and its audio context goes with it.
  useEffect(() => () => metronome.current?.dispose(), []);

  // Where a page turn is scrolling to. A second turn before it arrives (a pedal pressed twice) counts from there,
  // not from wherever the smooth scroll happens to be; the page number shows that page from the start of the turn.
  const goingTo = useRef<{ top: number; since: number } | null>(null);

  const measure = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const systems = el.querySelectorAll('[data-play-line]');
    if (systems.length > 0) {
      const top = (sys: Element) => sys.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
      const firstTop = top(systems[0]);
      lines.current = { firstTop, pitch: systems.length > 1 ? (top(systems[systems.length - 1]) - firstTop) / (systems.length - 1) : 0 };
    }
    const pending = goingTo.current;
    const at = pending && performance.now() - pending.since < TURN_MS ? pending.top : el.scrollTop;
    const next = { n: pageNumber(at, el.scrollHeight, el.clientHeight), of: pageCount(el.scrollHeight, el.clientHeight) };
    setPage(prev => (prev.n === next.n && prev.of === next.of ? prev : next));
  }, []);

  // The page count depends on the zoom, the music and the window.
  useLayoutEffect(measure, [measure, zoom, playLines]);
  // The first bar at the top of the screen, so a new line format opens where the player was reading (null: above the music).
  const reading = useRef<{ layout?: SheetLayout; zoom: number; bar: number | null }>({ layout, zoom, bar: null });
  useLayoutEffect(() => {
    const before = reading.current;
    reading.current = { layout, zoom, bar: before.bar };
    const el = scrollerRef.current;
    if (!el || !layout || !before.layout || before.layout.format === layout.format || before.bar === null) return;
    el.scrollTop = lines.current.firstTop + systemTopOf(layout, before.bar, zoom / 100);
  }, [layout, zoom]);
  // The width to fit depends on the window alone, and is read when the window or the scroller changes size: the zoom
  // it leads to must never be a reason to read it again. (The scroller always shows its scrollbar, so the zoom cannot
  // change the scroller's width either; a width that followed the zoom would flip between two sizes without end.)
  useLayoutEffect(() => {
    const onResize = () => {
      const el = scrollerRef.current;
      if (el) setWidth(el.clientWidth);
      measure();
    };
    onResize();
    window.addEventListener('resize', onResize);
    // A turned device can report its new size to the window before the scroller has it (a wide scale was laid out in the old width): read again when the scroller itself changes.
    const scroller = scrollerRef.current;
    let observer: ResizeObserver | null = null;
    if (scroller && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(onResize);
      observer.observe(scroller);
    }
    return () => { window.removeEventListener('resize', onResize); observer?.disconnect(); };
  }, [measure]);

  // The keys work from the first moment, and everything else on the page is out of reach while play mode is open.
  // A layout effect: it runs in the commit, so an Escape pressed when the overlay first shows is not lost to the page below.
  useLayoutEffect(() => {
    const region = regionRef.current;
    if (!region) return;
    region.focus();
    const others = [...document.body.children].filter(el => el !== region && !el.hasAttribute('inert'));
    others.forEach(el => el.setAttribute('inert', ''));
    return () => others.forEach(el => el.removeAttribute('inert'));
  }, []);

  useEffect(() => {
    if (!auto) return;
    let id = 0;
    let last: number | null = null;
    let carry = 0;
    travelled.current = 0;
    const step = (ts: number) => {
      const el = scrollerRef.current;
      if (!el) return;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - END_SLACK) { setAuto(false); return; }
      // The pace of the line the player reads: every line passes in the time its own beats take.
      const p = pace.current;
      const pitch = lines.current.pitch > 0 ? lines.current.pitch : ((p.lines[0]?.height ?? 0) * p.zoom) / 100;
      const at = systemAt(el.scrollTop + READ_AT * el.clientHeight, lines.current.firstTop, pitch, p.lines.length);
      const line = p.lines[at];
      const speed = line ? scrollSpeed(line.beats, p.bpm, p.zoom, line.height) : 0;
      const moved = last === null ? 0 : (speed * Math.min(ts - last, MAX_FRAME_MS)) / 1000;
      last = ts;
      const wait = leadIn(el.clientHeight) - travelled.current;
      if (wait > 0 && speed > 0) {
        travelled.current += moved;
        const left = Math.ceil(Math.max(0, wait - moved) / speed);
        setStartsIn(left > 0 ? left : null);
      } else {
        setStartsIn(null);
        carry += moved;
        const px = Math.floor(carry);
        if (px >= 1) { el.scrollTop += px; carry -= px; }
      }
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(id); setStartsIn(null); };
  }, [auto]);

  function onScroll() {
    const el = scrollerRef.current;
    if (el && goingTo.current && Math.abs(el.scrollTop - goingTo.current.top) < 1) goingTo.current = null;
    measure();
    const r = reading.current;
    const into = el ? el.scrollTop - lines.current.firstTop : 0;
    r.bar = r.layout && into > 0 ? topBar(r.layout, into, r.zoom / 100) : null;
  }

  /** A page turn (`dir` 1 or -1), or a jump to the first or the last page (`'first'`, `'last'`). */
  function turn(dir: 1 | -1 | 'first' | 'last') {
    const el = scrollerRef.current;
    if (!el) return;
    // While auto-scroll runs the turn is a jump: the next auto-scroll frame would cancel a smooth scroll.
    const smooth = !auto && !prefersReducedMotion();
    const pending = goingTo.current;
    const from = pending && smooth && performance.now() - pending.since < TURN_MS ? pending.top : el.scrollTop;
    const top = typeof dir === 'number' ? turnTarget(from, el.scrollHeight, el.clientHeight, dir) : edgeTarget(el.scrollHeight, el.clientHeight, dir);
    if (top === from) return;
    goingTo.current = smooth ? { top, since: performance.now() } : null;
    // After a turn the player reads from the top of the new page: auto-scroll waits again.
    travelled.current = 0;
    el.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
    measure();
  }

  /**
   * A tap or click on the left or right edge of the screen turns the page; on a phone or tablet a tap between the
   * edges shows or hides the toolbar. The scroller itself takes the click, so nothing lies over the sheet and a wheel
   * or a finger scrolls at the edges as anywhere.
   */
  function onTap(e: MouseEvent<HTMLDivElement>) {
    const x = e.clientX / window.innerWidth;
    const edge = edgeOf(formFactor);
    if (x < edge) turn(-1);
    else if (x > 1 - edge) turn(1);
    else if (touch) toggleControls();
  }

  /** Shows or hides the toolbar. The keys stay with Play mode: when the toolbar goes, focus inside it returns to the region. */
  function toggleControls() {
    if (controlsOn && barRef.current?.contains(document.activeElement)) regionRef.current?.focus();
    setControlsOn(on => !on);
  }

  /**
   * A mouse or finger on the toolbar hands the keyboard back to the region: a pedal that sends Space must turn the
   * page, not press the button last touched. A keyboard press (detail 0) keeps the focus where it is.
   */
  function onBarClick(e: MouseEvent<HTMLDivElement>) {
    if (e.detail > 0) regionRef.current?.focus();
  }

  function larger() { if (canGrow) changeZoom(stepZoom(zoom, 1)); }
  function smaller() { if (canShrink) changeZoom(zoomBelow(zoom)); }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    // Tab moves on to the toolbar: it shows before the focus moves, so the keyboard reaches its controls.
    if (e.key === 'Tab' && !showControls) flushSync(() => setControlsOn(true));
    if (e.key === 'Escape') {
      e.preventDefault();
      if (touchCard) setTouchCard(false);
      else if (help) setHelp(false);
      else onExit();
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    // A key press is a keyboard: the card opens on `?` on touch as well, and the button shows from then on.
    if (e.key === '?') { e.preventDefault(); setHelp(on => !on); return; }
    const from = e.target instanceof Element ? e.target : null;
    // The slider keeps its arrows; a focused button keeps Space and Enter.
    if (from?.closest('input') && SLIDER_KEYS.has(e.key)) return;
    const onButton = !!from?.closest('button');
    const handled = ['ArrowRight', 'ArrowDown', 'PageDown', 'ArrowLeft', 'ArrowUp', 'PageUp', 'Home', 'End', 'a', 'A', 'm', 'M', '+', '=', '-', '−'];
    // A held key, or a foot resting on the pedal, counts once.
    if (e.repeat && (handled.includes(e.key) || (e.key === ' ' && !onButton))) { e.preventDefault(); return; }
    switch (e.key) {
      case ' ':
        if (onButton) return;
        turn(1);
        break;
      case 'Enter':
        return;
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': turn(1); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': turn(-1); break;
      case 'Home': turn('first'); break;
      case 'End': turn('last'); break;
      case 'a': case 'A': setAuto(on => !on); break;
      case 'm': case 'M': toggleMetronome(); break;
      case '+': case '=': larger(); break;
      case '-': case '−': smaller(); break;
      default: return;
    }
    e.preventDefault();
  }

  // A− and A+ at their limit stay focusable (aria-disabled): a disabled button would drop the focus, and the keys with it.
  const toolbar = (
    <div ref={barRef} role="toolbar" aria-label="Play mode controls" className={touch ? `${s.bar} ${s.docked}` : s.bar} onClick={onBarClick}>
      <button type="button" className={s.btn} aria-label="Exit play mode (Esc)" title="Exit (Esc)" onClick={onExit}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        Exit
      </button>
      <span aria-hidden="true" className={s.rule} />
      <button type="button" className={s.btn} aria-label="First page" aria-keyshortcuts="Home" title="First page (Home)"
        aria-disabled={page.n <= 1} onClick={() => turn('first')}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 5v14" /><path d="m17 18-6-6 6-6" /></svg>
      </button>
      <button type="button" className={s.btn} aria-label="Previous page" title="Previous page (←, Page Up)" onClick={() => turn(-1)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
      </button>
      <span aria-live="polite" className={s.page}>Page {page.n} / {page.of}</span>
      <button type="button" className={s.btn} aria-label="Next page" title="Next page (→, Space, Page Down)" onClick={() => turn(1)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
      </button>
      <button type="button" className={s.btn} aria-label="Last page" aria-keyshortcuts="End" title="Last page (End)"
        aria-disabled={page.n >= page.of} onClick={() => turn('last')}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 5v14" /><path d="m7 18 6-6-6-6" /></svg>
      </button>
      <span aria-hidden="true" className={s.rule} />
      <button type="button" className={`${s.btn} ${auto ? s.on : ''}`} aria-pressed={auto} title="Auto-scroll (A)" onClick={() => setAuto(on => !on)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v14" /><path d="m6 13 6 6 6-6" /></svg>
        {auto ? 'Pause' : 'Auto-scroll'}
      </button>
      <label className={s.speed}>
        Tempo
        <input type="range" className={s.slider} aria-label="Tempo" min={range.min} max={range.max} step={1}
          value={bpm} onChange={e => changeTempo(Number(e.target.value))} />
        <span className={s.readout}>{speedLabel(fullLineBeats(beats), bpm, tempo, startsIn)}</span>
      </label>
      <button type="button" className={`${s.btn} ${clicking ? s.on : ''}`} aria-pressed={clicking} aria-keyshortcuts="M"
        title="Metronome (M)" onClick={toggleMetronome}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 3h6l4 18H5z" /><path d="m12 15 5-9" /></svg>
        Metronome
      </button>
      <span aria-hidden="true" className={s.rule} />
      <button type="button" className={s.btn} aria-label="A− Smaller" title="Smaller (−)" aria-disabled={!canShrink}
        onClick={smaller}>A−</button>
      <button type="button" className={s.btn} aria-label="A+ Larger" title="Larger (+)" aria-disabled={!canGrow}
        onClick={larger}>A+</button>
      <PaperChoice variant="toolbar" buttonClassName={s.btn} />
      {keysCard ? (
        <button type="button" className={`${s.btn} ${help ? s.on : ''}`} aria-label="? Keyboard shortcuts" aria-expanded={help}
          aria-keyshortcuts="?" title="Keyboard shortcuts (?)" onClick={() => setHelp(on => !on)}>?</button>
      ) : (
        <button type="button" className={`${s.btn} ${touchCard ? s.on : ''}`} aria-label="? How to use Play mode" aria-expanded={touchCard}
          onClick={() => setTouchCard(on => !on)}>?</button>
      )}
    </div>
  );

  return createPortal(
    <div ref={regionRef} role="region" aria-label="Play mode" tabIndex={-1} className={s.overlay} data-print-hide="" onKeyDown={onKey}>
      {/* A tap is a pointer shortcut; the keys on the region above do the same. Focusable on purpose: a scrolling area must be reachable by keyboard. */}
      <div ref={scrollerRef} data-testid="play-scroller" role="region" aria-label="Sheet music" tabIndex={0} className={s.scroller} onScroll={onScroll} // NOSONAR typescript:S6845
        onWheel={() => { goingTo.current = null; }} onTouchMove={() => { goingTo.current = null; }} onClick={onTap}>
        <div className={s.pad}>
          <div data-testid="play-zoom" className={s.zoomed} style={fitsFormat ? { zoom: zoom / 100, width: touchPaperWidth(format) } : { zoom: zoom / 100 }}>
            {content.node}
          </div>
        </div>
      </div>
      {touch ? showControls && (
        <div className={s.dock}>
          <p className={s.hint}>Tap the edges to turn</p>
          {toolbar}
        </div>
      ) : toolbar}
      {help && <KeysCard onClose={() => { setHelp(false); regionRef.current?.focus(); }} />}
      {touchCard && !help && <TouchCard onClose={() => { setTouchCard(false); regionRef.current?.focus(); }} />}
    </div>,
    document.body,
  );
}
