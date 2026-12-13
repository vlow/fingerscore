import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { derive } from '../domain/derive';
import { sampleDoc } from '../domain/fixture';
import { fullLineBeats, maxTouchZoom, scrollSpeed, sheetLines, speedLabel, systemBeats, tempoRange } from '../domain/playMode';
import { forgetUnsavedTempo, readPlayTempo } from '../state/playTempos';
import { WARMUP_SECONDS } from '../audio/metronome';
import { FakeAudioContext, type FakeNode } from '../test/fakeAudio';
import { DEFAULT_PREFS } from '../domain/transpose';
import { Paper } from '../render/Paper';
import { layoutSheet } from '../render/sheetLayout';
import { initTheme } from '../shell/theme';
import { DESKTOP_FORMAT, type LineFormat } from '../render/layout';
import { systemTopOf, topBar } from '../render/readingPosition';
import PlayMode, { edgeOf } from './PlayMode';

const KEY = 'fingerscore.playmode';
const TEMPO_KEY = 'fingerscore.playtempo';

/** Animation frames run by hand: frame(ms) calls the callbacks queued so far with that timestamp. */
let frames = new Map<number, FrameRequestCallback>();
let nextFrame = 1;
function frame(ts: number) {
  const due = [...frames.values()];
  frames = new Map();
  act(() => due.forEach(cb => cb(ts)));
}
/** A clock for auto-scroll: run(ms) plays that much time in frames of 100 ms. */
let now = 0;
function run(ms: number) {
  for (let t = 0; t < ms; t += 100) frame(now += 100);
}

/** The last audio context Play mode made, for the metronome tests. */
let audio: FakeAudioContext | null = null;
class RecordingContext extends FakeAudioContext {
  constructor() { super(); audio = this; }
}

beforeEach(() => {
  window.localStorage.clear();
  forgetUnsavedTempo();
  audio = null;
  vi.stubGlobal('AudioContext', RecordingContext);
  frames = new Map();
  now = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.set(nextFrame, cb); return nextFrame++; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => { frames.delete(id); });
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'wakeLock');
});

function open(onExit = vi.fn(), sheetId: string | null = null) {
  const doc = sampleDoc('asax');
  const derived = derive(doc, DEFAULT_PREFS);
  const layout = layoutSheet(doc, derived);
  const lines = sheetLines(doc, layout.systems, layout.systemHeight);
  const view = render(
    <PlayMode lines={lines} tempo={doc.tempo} timeSig={doc.timeSig} sheetId={sheetId} onExit={onExit}>
      <Paper doc={doc} derived={derived} layout={layout} playingId={null} readOnly />
    </PlayMode>,
  );
  const region = screen.getByRole('region', { name: 'Play mode' });
  const scroller = screen.getByTestId('play-scroller');
  const scrollTo = vi.fn();
  scroller.scrollTo = scrollTo as unknown as typeof scroller.scrollTo;
  return { ...view, doc, layout, region, scroller, scrollTo, onExit };
}

/** jsdom has no layout: give the scroller a size and tell the component it scrolled. */
function size(scroller: HTMLElement, scrollHeight: number, clientHeight: number, scrollTop = 0) {
  Object.defineProperty(scroller, 'scrollHeight', { configurable: true, value: scrollHeight });
  Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: clientHeight });
  Object.defineProperty(scroller, 'scrollTop', { configurable: true, writable: true, value: scrollTop });
  fireEvent.scroll(scroller);
}

const zoomOf = () => screen.getByTestId('play-zoom').style.zoom;
const stored = () => JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as unknown;

describe('PlayMode', () => {
  it('shows the sheet as text only, on page 1 of 1, with the keyboard focus', () => {
    const { region } = open();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('The Water Is Wide');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(region.querySelectorAll('[data-hit]')).toHaveLength(0);
    expect(screen.getByText('Page 1 / 1')).toBeInTheDocument();
    expect(region).toHaveFocus();
  });

  it('has a named scroll region that the keyboard reaches, and its keys work from there', async () => {
    const { region, scroller, scrollTo, onExit } = open();
    size(scroller, 2760, 1000);
    const sheet = screen.getByRole('region', { name: 'Sheet music' });
    expect(sheet).toBe(scroller);
    expect(sheet).toHaveAttribute('tabindex', '0');
    await userEvent.tab();
    expect(sheet).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(scrollTo).toHaveBeenCalledWith({ top: 880, behavior: 'smooth' });
    await userEvent.keyboard('{Escape}');
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(region).toContainElement(sheet);
  });

  it('shows A− and A+ as text and names each button after its visible text, then what it does', () => {
    open();
    for (const [name, text] of [['A− Smaller', 'A−'], ['A+ Larger', 'A+']]) {
      const button = screen.getByRole('button', { name });
      expect(button).toHaveTextContent(text);
      expect(name.startsWith(button.textContent!)).toBe(true);
    }
  });

  it('turns a page of 88 % with → and shows the page it is on', () => {
    const { region, scroller, scrollTo } = open();
    size(scroller, 2760, 1000);
    expect(screen.getByText('Page 1 / 3')).toBeInTheDocument();
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(scrollTo).toHaveBeenCalledWith({ top: 880, behavior: 'smooth' });
    size(scroller, 2760, 1000, 880);
    expect(screen.getByText('Page 2 / 3')).toBeInTheDocument();
  });

  it('shows the new page number as soon as a turn starts, in both directions', () => {
    const { region, scroller } = open();
    size(scroller, 2760, 1000);
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(screen.getByText('Page 2 / 3')).toBeInTheDocument();
    size(scroller, 2760, 1000, 300);   // on its way to 880
    expect(screen.getByText('Page 2 / 3')).toBeInTheDocument();
    size(scroller, 2760, 1000, 880);   // arrived
    fireEvent.keyDown(region, { key: 'ArrowLeft' });
    expect(screen.getByText('Page 1 / 3')).toBeInTheDocument();
    size(scroller, 2760, 1000, 500);   // on its way to 0
    expect(screen.getByText('Page 1 / 3')).toBeInTheDocument();
  });

  it('shows the page under the scroll again once a wheel stops a turn', () => {
    const { region, scroller } = open();
    size(scroller, 2760, 1000);
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    size(scroller, 2760, 1000, 300);
    fireEvent.wheel(scroller);
    size(scroller, 2760, 1000, 320);
    expect(screen.getByText('Page 1 / 3')).toBeInTheDocument();
  });

  it.each(['ArrowDown', 'PageDown', ' '])('turns forward with %j', key => {
    const { region, scroller, scrollTo } = open();
    size(scroller, 2760, 1000);
    fireEvent.keyDown(region, { key });
    expect(scrollTo).toHaveBeenCalledWith({ top: 880, behavior: 'smooth' });
  });

  it.each(['ArrowLeft', 'ArrowUp', 'PageUp'])('turns back with %j, and stops at the top', key => {
    const { region, scroller, scrollTo } = open();
    size(scroller, 2760, 1000, 100);
    fireEvent.keyDown(region, { key });
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('counts a second quick turn from where the first one is going, not from where the scroll is', () => {
    const { region, scroller, scrollTo } = open();
    size(scroller, 5000, 1000);
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    size(scroller, 5000, 1000, 300);   // the smooth scroll is on its way
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1760, behavior: 'smooth' });
    fireEvent.keyDown(region, { key: 'ArrowLeft' });
    fireEvent.keyDown(region, { key: 'ArrowLeft' });
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('counts from the scroll position again once the turn has arrived, or the player scrolls by hand', () => {
    const { region, scroller, scrollTo } = open();
    size(scroller, 5000, 1000);
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    size(scroller, 5000, 1000, 880);   // arrived
    size(scroller, 5000, 1000, 1000);  // then scrolled on by hand
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1760, behavior: 'smooth' });   // the next page start
    size(scroller, 5000, 1000, 1500);  // on its way to 1760
    fireEvent.wheel(scroller);
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    // from 1500, not from 1760: that would be 2640
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1760, behavior: 'smooth' });
  });

  it('turns with the toolbar buttons and the tap zones', async () => {
    const user = userEvent.setup();
    const { region, scroller, scrollTo } = open();
    size(scroller, 2760, 1000, 880);
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(region).toHaveFocus();   // a click hands the keys back: a pedal's Space must not press the button again
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1760, behavior: 'smooth' });
    size(scroller, 2760, 1000, 1760);
    await user.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 880, behavior: 'smooth' });
    size(scroller, 2760, 1000, 880);
    // The screen edges: the outer 12 % on each side (jsdom's window is 1024 px wide).
    fireEvent.click(scroller, { clientX: 100 });
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' });
    size(scroller, 2760, 1000, 0);
    fireEvent.click(scroller, { clientX: 950 });
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 880, behavior: 'smooth' });
    scrollTo.mockClear();
    fireEvent.click(scroller, { clientX: 500 });
    expect(scrollTo).not.toHaveBeenCalled();
    // Nothing lies over the sheet's edges, so a wheel or a finger scrolls there too.
    expect(region.querySelector('[data-turn]')).toBeNull();
  });

  it('goes to the first and the last page with Home, End and the toolbar, and marks the button at its end', async () => {
    const user = userEvent.setup();
    const { region, scroller, scrollTo } = open();
    size(scroller, 2760, 1000, 880);
    const first = screen.getByRole('button', { name: 'First page' });
    const last = screen.getByRole('button', { name: 'Last page' });
    expect(first).toHaveAttribute('aria-keyshortcuts', 'Home');
    expect(last).toHaveAttribute('aria-keyshortcuts', 'End');
    expect(first).toHaveAttribute('aria-disabled', 'false');
    expect(last).toHaveAttribute('aria-disabled', 'false');
    fireEvent.keyDown(region, { key: 'End' });
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1760, behavior: 'smooth' });
    expect(screen.getByText('Page 3 / 3')).toBeInTheDocument();
    size(scroller, 2760, 1000, 1760);
    expect(last).toHaveAttribute('aria-disabled', 'true');
    fireEvent.keyDown(region, { key: 'Home' });
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' });
    size(scroller, 2760, 1000, 0);
    expect(first).toHaveAttribute('aria-disabled', 'true');
    scrollTo.mockClear();
    await user.click(first);
    expect(scrollTo).not.toHaveBeenCalled();
    await user.click(last);
    expect(region).toHaveFocus();
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1760, behavior: 'smooth' });
    size(scroller, 2760, 1000, 1760);
    await user.click(first);
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('keeps Home and End for the tempo slider', () => {
    const { scroller, scrollTo } = open();
    size(scroller, 2760, 1000, 880);
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Tempo' }), { key: 'End' });
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('does nothing on a turn when the sheet fits the screen', () => {
    const { region, scroller, scrollTo } = open();
    size(scroller, 900, 1000);
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(scrollTo).not.toHaveBeenCalled();
    expect(screen.getByText('Page 1 / 1')).toBeInTheDocument();
  });

  it('exits with Esc and with the Exit button', async () => {
    const user = userEvent.setup();
    const { region, onExit } = open();
    fireEvent.keyDown(region, { key: 'Escape' });
    expect(onExit).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Exit play mode (Esc)' }));
    expect(onExit).toHaveBeenCalledTimes(2);
  });

  it('starts at 125 %, zooms with + and −, and remembers the size', async () => {
    const user = userEvent.setup();
    const { region } = open();
    expect(zoomOf()).toBe('1.25');
    fireEvent.keyDown(region, { key: '+' });
    expect(zoomOf()).toBe('1.5');
    expect(stored()).toEqual({ zoom: 150 });
    fireEvent.keyDown(region, { key: '-' });
    fireEvent.keyDown(region, { key: '-' });
    expect(zoomOf()).toBe('1');
    await user.click(screen.getByRole('button', { name: 'A+ Larger' }));
    expect(zoomOf()).toBe('1.25');
    await user.click(screen.getByRole('button', { name: 'A− Smaller' }));
    expect(stored()).toEqual({ zoom: 100 });
  });

  it('keeps A+ focusable at the largest size, so the keys go on working', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(KEY, JSON.stringify({ zoom: 175 }));
    const { onExit } = open();
    const larger = screen.getByRole('button', { name: 'A+ Larger' });
    await user.click(larger);
    expect(zoomOf()).toBe('2');
    expect(larger).toHaveAttribute('aria-disabled', 'true');
    larger.focus();
    await user.keyboard('{Enter}');
    expect(larger).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('never shows the paper wider than the screen', async () => {
    const user = userEvent.setup();
    const { scroller, region } = open();
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 1024 });
    fireEvent(window, new Event('resize'));
    expect(Number(zoomOf())).toBeCloseTo(1000 / 940, 3);
    const larger = screen.getByRole('button', { name: 'A+ Larger' });
    expect(larger).toHaveAttribute('aria-disabled', 'true');
    fireEvent.keyDown(region, { key: '+' });
    expect(stored()).toBeNull();
    // Smaller steps from what is on screen, to the next size on the grid.
    await user.click(screen.getByRole('button', { name: 'A− Smaller' }));
    expect(zoomOf()).toBe('1');
    expect(stored()).toEqual({ zoom: 100 });
    expect(larger).toHaveAttribute('aria-disabled', 'false');
    // A wider screen shows the chosen size again.
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 1600 });
    fireEvent(window, new Event('resize'));
    fireEvent.keyDown(region, { key: '+' });
    expect(zoomOf()).toBe('1.25');
  });

  it('settles on one size when a scrollbar comes and goes with the zoom', () => {
    // A classic scrollbar takes 15 px of width when the sheet is taller than the screen. If the fit followed that
    // width, a window at the tipping point would flip between two sizes for ever.
    const { scroller } = open();
    Object.defineProperty(scroller, 'clientWidth', {
      configurable: true,
      get: () => (Number(zoomOf()) >= 1.05 ? 1000 : 1015),
    });
    fireEvent(window, new Event('resize'));
    fireEvent(window, new Event('resize'));
    expect(screen.getByRole('region', { name: 'Play mode' })).toBeInTheDocument();
    expect(Number(zoomOf())).toBeGreaterThan(1);
  });

  it('opens with the stored size', () => {
    window.localStorage.setItem(KEY, JSON.stringify({ zoom: 175 }));
    open();
    expect(zoomOf()).toBe('1.75');
  });

  it.each(['{"zoom":999}', 'not json', '[]', 'null'])('falls back to the default size for stored %s', raw => {
    window.localStorage.setItem(KEY, raw);
    open();
    expect(zoomOf()).toBe('1.25');
  });

  it('opens at the sheet’s tempo when the sheet has none stored', () => {
    const { doc } = open(vi.fn(), 's1');
    expect(screen.getByRole('slider', { name: 'Tempo' })).toHaveValue(String(doc.tempo));
    expect(readout()).toMatch(new RegExp(`^♩ = ${doc.tempo} · 100% · `));
  });

  it('opens at the stored tempo of this sheet, kept in the sheet’s range', () => {
    window.localStorage.setItem(TEMPO_KEY, JSON.stringify({ s1: 999, s2: 70 }));
    const { doc } = open(vi.fn(), 's1');
    expect(screen.getByRole('slider', { name: 'Tempo' })).toHaveValue(String(tempoRange(doc.tempo).max));
  });

  it('stores a tempo change for this sheet and leaves the sheet alone', () => {
    const { doc } = open(vi.fn(), 's1');
    const before = JSON.stringify(doc);
    const bpm = Math.round(doc.tempo * 0.8);
    fireEvent.change(screen.getByRole('slider', { name: 'Tempo' }), { target: { value: String(bpm) } });
    expect(readPlayTempo('s1')).toBe(bpm);
    expect(readout()).toMatch(new RegExp(`^♩ = ${bpm} · 80% · `));
    expect(JSON.stringify(doc)).toBe(before);
  });

  /** Starts auto-scroll on a tall sheet and returns the pace (px/s at 100 %) of the first two lines, slowest first. */
  function startAuto(o: ReturnType<typeof open>) {
    size(o.scroller, 50000, 1000);
    fireEvent.keyDown(o.region, { key: 'a' });
    frame(now);
    const beats = systemBeats(o.doc, o.layout.systems);
    const pace = beats.slice(0, 2).map(b => scrollSpeed(b, o.doc.tempo, 125, o.layout.systemHeight)).sort((a, b) => a - b);
    return { beats, slow: pace[0], fast: pace[1] };
  }
  const readout = () => screen.getByRole('slider', { name: 'Tempo' }).nextElementSibling!.textContent!;

  it('waits until the music is 35 % down the screen, then scrolls at the pace of the music', () => {
    const o = open();
    const { slow, fast } = startAuto(o);
    expect(screen.getByRole('button', { name: 'Pause' })).toHaveAttribute('aria-pressed', 'true');
    // 350 px of a 1000 px screen: the music takes 350 / pace seconds to get there. Nothing moves before.
    const wait = 350 / fast;
    run(Math.floor(wait - 1) * 1000);
    expect(o.scroller.scrollTop).toBe(0);
    expect(readout()).toMatch(/^♩ = 100 · 100% · starts in \d+ s$/);
    run(Math.ceil(350 / slow - Math.floor(wait - 1)) * 1000);
    expect(readout()).toMatch(/^♩ = 100 · 100% · 1 line \/ \d+ s$/);
    // From here the sheet moves as fast as the music: 3 s of it.
    const from = o.scroller.scrollTop;
    run(3000);
    expect(o.scroller.scrollTop - from).toBeGreaterThanOrEqual(Math.floor(slow * 3) - 1);
    expect(o.scroller.scrollTop - from).toBeLessThanOrEqual(Math.ceil(fast * 3) + 1);
  });

  it('paces every line by its own beats: a short last line does not hurry the others', () => {
    const o = open();
    const { beats } = startAuto(o);
    // Put the reading line in the fourth line (lines are the layout's system height × 1.25 apart; jsdom measures nothing).
    run(15000);   // past the wait
    o.scroller.scrollTop = 1000 - 350 + 100;
    const from = o.scroller.scrollTop;
    const at = Math.floor((from + 350) / (o.layout.systemHeight * 1.25));
    run(1000);
    const expected = scrollSpeed(beats[at], o.doc.tempo, 125, o.layout.systemHeight);
    expect(Math.abs(o.scroller.scrollTop - from - expected)).toBeLessThanOrEqual(1.5);
    expect(beats[beats.length - 1]).toBeLessThan(beats[at]);   // the sample ends on a short line
  });

  it('stops at the end of the sheet', () => {
    const o = open();
    startAuto(o);
    o.scroller.scrollTop = 49000;
    run(100);
    expect(screen.getByRole('button', { name: 'Auto-scroll' })).toHaveAttribute('aria-pressed', 'false');
    expect(frames.size).toBe(0);
  });

  it('waits again after a page turn: the player reads from the top of the new page', () => {
    const o = open();
    startAuto(o);
    run(60000);
    expect(readout()).toMatch(/1 line/);
    fireEvent.keyDown(o.region, { key: 'ArrowRight' });
    const from = o.scroller.scrollTop;
    run(1000);
    expect(readout()).toMatch(/starts in/);
    expect(o.scroller.scrollTop).toBe(from);
  });

  it('switches auto-scroll off at once when the sheet fits the screen', () => {
    const { region, scroller } = open();
    size(scroller, 900, 1000);
    fireEvent.keyDown(region, { key: 'A' });
    frame(0);
    expect(screen.getByRole('button', { name: 'Auto-scroll' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('pauses auto-scroll with the button', async () => {
    const user = userEvent.setup();
    const { scroller } = open();
    size(scroller, 5000, 1000);
    await user.click(screen.getByRole('button', { name: 'Auto-scroll' }));
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(frames.size).toBe(0);
    expect(screen.getByRole('button', { name: 'Auto-scroll' })).toBeInTheDocument();
  });

  it('shows the time of a full line and follows the tempo slider', () => {
    const o = open();
    const full = fullLineBeats(systemBeats(o.doc, o.layout.systems));
    const half = o.doc.tempo / 2;
    expect(readout()).toBe(speedLabel(full, o.doc.tempo, o.doc.tempo));
    const slider = screen.getByRole('slider', { name: 'Tempo' });
    expect(slider).toHaveAttribute('min', String(tempoRange(o.doc.tempo).min));
    expect(slider).toHaveAttribute('max', String(tempoRange(o.doc.tempo).max));
    // A running scroll takes the new speed without a restart.
    startAuto(o);
    run(60000);
    let from = o.scroller.scrollTop;
    run(2000);
    const before = o.scroller.scrollTop - from;
    fireEvent.change(slider, { target: { value: String(half) } });
    expect(readout()).toBe(speedLabel(full, half, o.doc.tempo));
    expect(readPlayTempo(null)).toBe(half);
    from = o.scroller.scrollTop;
    run(2000);
    expect(Math.abs((o.scroller.scrollTop - from) * 2 - before)).toBeLessThanOrEqual(4);
  });

  it('leaves the arrow keys to the tempo slider, and Space to a focused button', () => {
    const { scroller, scrollTo } = open();
    size(scroller, 2760, 1000);
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Tempo' }), { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByRole('button', { name: 'A+ Larger' }), { key: ' ' });
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('turns with Page Down and Space from the slider: a pedal works wherever the focus is', () => {
    const { scroller, scrollTo } = open();
    size(scroller, 2760, 1000);
    const slider = screen.getByRole('slider', { name: 'Tempo' });
    fireEvent.keyDown(slider, { key: 'PageDown' });
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 880, behavior: 'smooth' });
    fireEvent.keyDown(slider, { key: 'a' });
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  it('turns one page for a held key', () => {
    const { region, scroller, scrollTo } = open();
    size(scroller, 5000, 1000);
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    fireEvent.keyDown(region, { key: 'ArrowRight', repeat: true });
    fireEvent.keyDown(region, { key: 'ArrowRight', repeat: true });
    expect(scrollTo).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(region, { key: 'a', repeat: true });
    expect(screen.getByRole('button', { name: 'Auto-scroll' })).toBeInTheDocument();
  });

  it('turns at once while auto-scroll runs, and auto-scroll goes on from the new place', () => {
    const { region, scroller, scrollTo } = open();
    size(scroller, 5000, 1000);
    fireEvent.keyDown(region, { key: 'a' });
    frame(0);
    // A smooth scroll would be cancelled by the next auto-scroll frame.
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 880, behavior: 'auto' });
    size(scroller, 5000, 1000, 880);
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1760, behavior: 'auto' });
  });

  it('does not jump after the tab was hidden: a long gap between frames counts as a short one', () => {
    const o = open();
    startAuto(o);
    run(60000);
    const from = o.scroller.scrollTop;
    frame(now += 30000);
    expect(o.scroller.scrollTop - from).toBeLessThan(10);
  });

  describe('metronome', () => {
    beforeEach(() => { vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }); });
    afterEach(() => { vi.useRealTimers(); });

    const button = () => screen.getByRole('button', { name: 'Metronome' });
    const clicks = (): FakeNode[] => audio?.of('oscillator') ?? [];
    /** Plays `seconds` of audio-clock time; the metronome's scheduler runs as it would. */
    function advance(seconds: number) {
      for (let t = 0; t < seconds - 1e-9; t += 0.005) {
        if (audio) audio.currentTime += 0.005;
        act(() => { vi.advanceTimersByTime(5); });
      }
    }

    it('turns on and off with the button and with M, once per press', async () => {
      const { region } = open();
      expect(button()).toHaveAttribute('aria-pressed', 'false');
      expect(button()).toHaveAttribute('aria-keyshortcuts', 'M');
      expect(button()).toHaveAttribute('title', 'Metronome (M)');
      fireEvent.click(button());
      expect(button()).toHaveAttribute('aria-pressed', 'true');
      advance(WARMUP_SECONDS + 0.05);
      expect(clicks().length).toBeGreaterThan(0);
      fireEvent.keyDown(region, { key: 'm' });
      expect(button()).toHaveAttribute('aria-pressed', 'false');
      fireEvent.keyDown(region, { key: 'M' });
      expect(button()).toHaveAttribute('aria-pressed', 'true');
      fireEvent.keyDown(region, { key: 'M', repeat: true });
      expect(button()).toHaveAttribute('aria-pressed', 'true');
    });

    it('turns on with M from the tempo slider and from a focused button', () => {
      open();
      fireEvent.keyDown(screen.getByRole('slider', { name: 'Tempo' }), { key: 'm' });
      expect(button()).toHaveAttribute('aria-pressed', 'true');
      fireEvent.keyDown(screen.getByRole('button', { name: 'A+ Larger' }), { key: 'm' });
      expect(button()).toHaveAttribute('aria-pressed', 'false');
    });

    it('clicks at the Play mode tempo and takes a change at the next beat', () => {
      const { region, doc } = open();
      fireEvent.keyDown(region, { key: 'm' });
      const beat = 60 / doc.tempo;
      advance(WARMUP_SECONDS + 0.03 + beat + 0.01);
      const starts = () => clicks().map(o => o.start.mock.calls[0][0] as number);
      expect(starts()[1] - starts()[0]).toBeCloseTo(beat, 3);
      const half = doc.tempo / 2;
      fireEvent.change(screen.getByRole('slider', { name: 'Tempo' }), { target: { value: String(half) } });
      advance(2 * beat + 0.2);
      expect(starts()[2] - starts()[1]).toBeCloseTo(2 * beat, 3);
    });

    it('falls silent when Play mode closes', () => {
      const { region, unmount } = open();
      fireEvent.keyDown(region, { key: 'm' });
      const made = clicks().length;
      unmount();
      for (const o of clicks()) expect(o.stop).toHaveBeenCalledWith();
      advance(2);
      expect(clicks()).toHaveLength(made);
    });

    it('closes its audio context when Play mode closes', () => {
      const { region, unmount } = open();
      fireEvent.keyDown(region, { key: 'm' });
      unmount();
      expect(audio!.close).toHaveBeenCalledTimes(1);
    });

    it('lists M in the Play mode keys card', () => {
      const { region } = open();
      fireEvent.keyDown(region, { key: '?' });
      const card = screen.getByRole('dialog', { name: 'Play mode keys' });
      expect(card).toHaveTextContent('Metronome on or off');
    });
  });

  it('exits with Esc from the slider too', () => {
    const { onExit } = open();
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Tempo' }), { key: 'Escape' });
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('makes the rest of the page inert while it is open', () => {
    const other = document.createElement('div');
    document.body.append(other);
    const { unmount, region } = open();
    expect(other).toHaveAttribute('inert');
    expect(region.closest('[inert]')).toBeNull();
    unmount();
    expect(other).not.toHaveAttribute('inert');
    other.remove();
  });

  it('opens in a browser without a wake lock, and in one that refuses it', async () => {
    open().unmount();
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: () => Promise.reject(new Error('no')) } });
    open();
    await act(async () => {});
    expect(screen.getByRole('region', { name: 'Play mode' })).toBeInTheDocument();
  });

  it('keeps the screen awake while open and lets go on exit', async () => {
    const release = vi.fn(() => Promise.resolve());
    const request = vi.fn(() => Promise.resolve({ release }));
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
    const { unmount, region, scroller } = open();
    await act(async () => {});
    expect(request).toHaveBeenCalledWith('screen');
    size(scroller, 5000, 1000);
    fireEvent.keyDown(region, { key: 'a' });
    expect(frames.size).toBe(1);
    unmount();
    expect(release).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);
  });
});

describe('PlayMode paper', () => {
  function openIn(theme: 'light' | 'dark') {
    window.localStorage.setItem('fingerscore.theme', theme);
    initTheme();
    return open();
  }
  const paper = () => screen.getByTestId('paper');

  it('shows no paper choice in light mode', () => {
    openIn('light');
    expect(screen.queryByRole('button', { name: /^Paper:/ })).toBeNull();
  });

  it('draws on Night paper in dark mode and changes it from the toolbar', async () => {
    const user = userEvent.setup();
    openIn('dark');
    expect(paper()).toHaveAttribute('data-paper', 'night');
    await user.click(screen.getByRole('button', { name: 'Paper: Night' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Sepia' }));
    expect(paper()).toHaveAttribute('data-paper', 'sepia');
    expect(screen.getByRole('button', { name: 'Paper: Sepia' })).toBeInTheDocument();
    expect(window.localStorage.getItem('fingerscore.paper')).toBe('sepia');
  });

  it('keeps the keys of the open paper menu: arrows turn no page and Escape closes the menu, not play mode', async () => {
    const user = userEvent.setup();
    const { scroller, scrollTo, onExit } = openIn('dark');
    size(scroller, 3000, 800);
    await user.click(screen.getByRole('button', { name: 'Paper: Night' }));
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}');
    expect(scrollTo).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(onExit).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('hands the keyboard back to play mode after a choice by mouse', async () => {
    const user = userEvent.setup();
    const { region } = openIn('dark');
    await user.click(screen.getByRole('button', { name: 'Paper: Night' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Dimmed' }));
    expect(region).toHaveFocus();
  });
});

describe('edgeOf', () => {
  it('gives the share of the width each edge zone takes', () => {
    expect(edgeOf('desktop')).toBe(0.12);
    expect(edgeOf('phone')).toBe(1 / 3);
    expect(edgeOf('tabletPortrait')).toBe(0.25);
    expect(edgeOf('tabletLandscape')).toBe(0.25);
  });
});

describe('PlayMode on touch', () => {
  /** A viewport of `width` × `height` whose primary pointer is coarse (a finger) or fine (a mouse). */
  function viewport(width: number, coarse: boolean, height = 844) {
    vi.stubGlobal('innerWidth', width);
    vi.stubGlobal('innerHeight', height);
    vi.stubGlobal('matchMedia', vi.fn((q: string) => ({
      matches: q === (coarse ? '(pointer: coarse)' : '(pointer: fine)'),
      addEventListener: () => {},
      removeEventListener: () => {},
    })));
  }
  const toolbar = () => screen.queryByRole('toolbar', { name: 'Play mode controls' });
  const touchCard = () => screen.queryByRole('dialog', { name: 'How to use Play mode' });
  /** Touch Play mode opens with the card that says what a tap does: close it, as a player does before playing. */
  function closeTouchCard() {
    const card = touchCard();
    if (card) fireEvent.click(within(card).getByRole('button', { name: 'Close' }));
  }

  /** Play mode with a sheet laid out for the format it asks for; `sheet` records each format asked for. */
  function openSheet() {
    const doc = sampleDoc('asax');
    const derived = derive(doc, DEFAULT_PREFS);
    const sheet = vi.fn((format: LineFormat) => {
      const layout = layoutSheet(doc, derived, {}, format);
      return { node: <Paper doc={doc} derived={derived} layout={layout} playingId={null} readOnly touch />, lines: sheetLines(doc, layout.systems, layout.systemHeight), layout };
    });
    render(<PlayMode tempo={doc.tempo} timeSig={doc.timeSig} sig={derived.sig} onExit={vi.fn()}>{sheet}</PlayMode>);
    closeTouchCard();
    const region = screen.getByRole('region', { name: 'Play mode' });
    const scroller = screen.getByTestId('play-scroller');
    const scrollTo = vi.fn();
    scroller.scrollTo = scrollTo as unknown as typeof scroller.scrollTo;
    return { sheet, region, scroller, scrollTo };
  }

  /** Gives the scroller the window's width, as it has on screen, and tells Play mode the window changed. */
  function widen(scroller: HTMLElement) {
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: window.innerWidth });
    fireEvent(window, new Event('resize'));
  }

  it('hides the controls until a tap in the middle, and turns with a tap on a third of the phone', () => {
    viewport(390, true);
    const { scroller, scrollTo } = openSheet();
    expect(toolbar()).toBeNull();
    fireEvent.click(scroller, { clientX: 195 });
    expect(toolbar()).toBeInTheDocument();
    expect(screen.getByText('Tap the edges to turn')).toBeInTheDocument();
    fireEvent.click(scroller, { clientX: 195 });
    expect(toolbar()).toBeNull();
    expect(scrollTo).not.toHaveBeenCalled();
    size(scroller, 3000, 800, 1000);
    fireEvent.click(scroller, { clientX: 117 });   // 30 %
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 704, behavior: 'smooth' });
    size(scroller, 3000, 800, 1000);
    fireEvent.click(scroller, { clientX: 273 });   // 70 %
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1408, behavior: 'smooth' });
    expect(toolbar()).toBeNull();
  });

  it('keeps the toolbar and the 12 % edges on the desktop', () => {
    viewport(1280, false);
    const { scroller, scrollTo } = openSheet();
    expect(toolbar()).toBeInTheDocument();
    size(scroller, 3000, 800, 1000);
    fireEvent.click(scroller, { clientX: 384 });   // 30 %
    expect(scrollTo).not.toHaveBeenCalled();
    expect(toolbar()).toBeInTheDocument();
    expect(screen.queryByText('Tap the edges to turn')).toBeNull();
  });

  it('turns a quarter of the tablet into each edge zone', () => {
    viewport(1024, true, 768);
    const { scroller, scrollTo } = openSheet();
    size(scroller, 3000, 800, 1000);
    fireEvent.click(scroller, { clientX: 300 });   // 29 %: the middle on a tablet
    expect(scrollTo).not.toHaveBeenCalled();
    expect(toolbar()).toBeInTheDocument();
    fireEvent.click(scroller, { clientX: 200 });   // 20 %
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 704, behavior: 'smooth' });
  });

  it('format follows zoom: fewer bars per line at a larger size, and the paper always fills the width', () => {
    viewport(390, true);
    const upright = openSheet();
    widen(upright.scroller);
    expect(upright.sheet).toHaveBeenLastCalledWith({ systemWidth: 456, maxBars: 2 });   // a phone opens at 75 %
    expect(zoomOf()).toBe('0.75');
    expect(screen.getByTestId('play-zoom').style.width).toBe('488px');   // 488 × 0.75 = 366 = 390 − 24
    fireEvent.keyDown(upright.region, { key: '+' });
    expect(upright.sheet).toHaveBeenLastCalledWith({ systemWidth: 334, maxBars: 1 });
    expect(zoomOf()).toBe('1');
    cleanup();
    window.localStorage.setItem(KEY, JSON.stringify({ zoom: 75 }));
    viewport(844, true, 390);   // a phone turned sideways
    const turned = openSheet();
    widen(turned.scroller);
    expect(turned.sheet).toHaveBeenLastCalledWith({ systemWidth: 1061, maxBars: 4 });
    fireEvent.keyDown(turned.region, { key: '+' });   // 100 %
    expect(turned.sheet).toHaveBeenLastCalledWith({ systemWidth: 788, maxBars: 3 });
    expect(zoomOf()).toBe('1');
    expect(turned.sheet.mock.calls.filter(([f]) => f.maxBars === 3 && f.systemWidth === 788)).toHaveLength(1);   // one object per size
  });

  it('opens at 100 % on a tablet, and a stored zoom wins', () => {
    viewport(820, true, 1180);
    const portrait = openSheet();
    widen(portrait.scroller);
    expect(zoomOf()).toBe('1');
    expect(window.localStorage.getItem(KEY)).toBeNull();   // opening stores nothing
    expect(portrait.sheet).toHaveBeenLastCalledWith({ systemWidth: 764, maxBars: 3 });
    cleanup();
    window.localStorage.setItem(KEY, JSON.stringify({ zoom: 150 }));
    const stored = openSheet();
    widen(stored.scroller);
    expect(zoomOf()).toBe('1.5');
  });

  it('keeps A+ on touch below 200 % and A− above 75 %: every step changes the size', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(KEY, JSON.stringify({ zoom: 200 }));
    viewport(844, true, 390);
    const { scroller } = openSheet();
    widen(scroller);
    fireEvent.click(scroller, { clientX: 422 });
    const larger = screen.getByRole('button', { name: 'A+ Larger' });
    const smaller = screen.getByRole('button', { name: 'A− Smaller' });
    expect(larger).toHaveAttribute('aria-disabled', 'true');
    expect(smaller).toHaveAttribute('aria-disabled', 'false');
    for (const zoom of ['1.75', '1.5', '1.25', '1', '0.75']) {
      await user.click(smaller);
      expect(zoomOf()).toBe(zoom);
      expect(larger).toHaveAttribute('aria-disabled', 'false');
    }
    expect(smaller).toHaveAttribute('aria-disabled', 'true');
    await user.click(larger);
    expect(zoomOf()).toBe('1');
    expect(smaller).toHaveAttribute('aria-disabled', 'false');
  });

  it('stops A+ at the zoom where one bar still fits, shows a larger stored zoom at it and does not store that', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(KEY, JSON.stringify({ zoom: 200 }));
    viewport(390, true);
    const cap = maxTouchZoom(390, derive(sampleDoc('asax'), DEFAULT_PREFS).sig);
    expect(cap).toBeLessThan(200);
    const { scroller } = openSheet();
    widen(scroller);
    fireEvent.click(scroller, { clientX: 195 });
    expect(zoomOf()).toBe(String(cap / 100));
    expect(screen.getByRole('button', { name: 'A+ Larger' })).toHaveAttribute('aria-disabled', 'true');
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual({ zoom: 200 });
    await user.click(screen.getByRole('button', { name: 'A− Smaller' }));
    expect(zoomOf()).toBe(String((cap - 25) / 100));   // steps from the zoom on screen
    expect(screen.getByRole('button', { name: 'A+ Larger' })).toHaveAttribute('aria-disabled', 'false');
  });

  it('snaps a stored zoom off the grid down to it: 110 → 100', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(KEY, JSON.stringify({ zoom: 110 }));
    viewport(844, true, 390);
    const { scroller } = openSheet();
    widen(scroller);
    fireEvent.click(scroller, { clientX: 422 });
    await user.click(screen.getByRole('button', { name: 'A− Smaller' }));
    expect(zoomOf()).toBe('1');
  });

  it('follows the form factor while no zoom is stored, and writes nothing on opening', () => {
    viewport(390, true);
    const { scroller } = openSheet();
    widen(scroller);
    expect(zoomOf()).toBe('0.75');
    expect(window.localStorage.getItem(KEY)).toBeNull();
    viewport(820, true, 1180);
    widen(scroller);
    expect(zoomOf()).toBe('1');
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it('keeps a node child at its own width on touch: a scale fits the screen', () => {
    viewport(390, true);
    render(
      <PlayMode lines={[{ beats: 15, height: 200 }]} tempo={60} timeSig={[4, 4]} onExit={vi.fn()}>
        <div data-play-line="">scale</div>
      </PlayMode>,
    );
    widen(screen.getByTestId('play-scroller'));
    expect(Number(zoomOf())).toBeCloseTo(366 / 940);
    expect(screen.getByTestId('play-zoom').style.width).toBe('');
  });

  it('keeps the bar at the top of the screen when a new zoom changes the line format', () => {
    window.localStorage.setItem(KEY, JSON.stringify({ zoom: 100 }));
    viewport(844, true, 390);
    const { sheet, scroller, region } = openSheet();
    widen(scroller);   // 100 %: 788 px of systems, three bars a line
    const narrow = sheet.mock.results[sheet.mock.results.length - 1].value.layout;
    expect(narrow.format).toEqual({ systemWidth: 788, maxBars: 3 });
    // jsdom has no layout: the systems start at the top of the scrolled content.
    const rects = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return { top: this.hasAttribute('data-play-line') ? -scroller.scrollTop : 0 } as DOMRect;
    });
    size(scroller, 20000, 390, 2000);
    const bar = topBar(narrow, 2000, Number(zoomOf()));
    expect(bar).toBeGreaterThan(0);
    fireEvent.keyDown(region, { key: '-' });   // 75 %: 645 px, four bars a line
    const wide = sheet.mock.results[sheet.mock.results.length - 1].value.layout;
    expect(wide.format).toEqual({ systemWidth: 1061, maxBars: 4 });
    expect(scroller.scrollTop).toBeCloseTo(systemTopOf(wide, bar, Number(zoomOf())));
    rects.mockRestore();
  });

  it('lays the sheet out in the desktop format on the desktop', () => {
    viewport(1280, false);
    const { sheet, scroller } = openSheet();
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 300 });
    fireEvent(window, new Event('resize'));
    expect(sheet).toHaveBeenLastCalledWith(DESKTOP_FORMAT);
    expect(sheet.mock.calls.every(([f]) => f === DESKTOP_FORMAT)).toBe(true);
  });

  it('no Listen button in Play mode, and no keys button on touch while no keyboard is known', () => {
    viewport(390, true);
    const { scroller } = openSheet();
    fireEvent.click(scroller, { clientX: 195 });
    expect(toolbar()).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /listen/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /keyboard shortcuts/i })).toBeNull();
  });

  it('touch with a keyboard known: the ? button shows and opens the keys card', () => {
    viewport(1180, true, 820);
    const { scroller, region } = openSheet();
    // A key press shows a keyboard is there (an iPad with a keyboard).
    fireEvent.keyDown(region, { key: 'x' });
    fireEvent.click(scroller, { clientX: 590 });
    const button = screen.getByRole('button', { name: /keyboard shortcuts/i });
    expect(button).toHaveAttribute('aria-keyshortcuts', '?');
    fireEvent.click(button);
    expect(screen.getByRole('dialog', { name: 'Play mode keys' })).toBeInTheDocument();
    fireEvent.keyDown(region, { key: '?' });
    expect(screen.queryByRole('dialog', { name: 'Play mode keys' })).toBeNull();
  });

  it('touch: the ? key opens the keys card, a keyboard being proved by the press', () => {
    viewport(1180, true, 820);
    const { region } = openSheet();
    fireEvent.keyDown(region, { key: '?' });
    expect(screen.getByRole('dialog', { name: 'Play mode keys' })).toBeInTheDocument();
  });

  it('turns with the pedal keys while the controls are hidden', () => {
    viewport(390, true);
    const { region, scroller, scrollTo } = openSheet();
    size(scroller, 3000, 800, 0);
    fireEvent.keyDown(region, { key: 'PageDown' });
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 704, behavior: 'smooth' });
    expect(toolbar()).toBeNull();
  });

  it('shows the controls to the keyboard: Tab reaches them', async () => {
    const user = userEvent.setup();
    viewport(390, true);
    const { region } = openSheet();
    expect(region).toHaveFocus();
    await user.tab();
    await user.tab();
    expect(toolbar()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exit play mode (Esc)' })).toHaveFocus();
  });

  it('gives the keys back to Play mode when a tap hides the controls under the focus', async () => {
    const user = userEvent.setup();
    viewport(390, true);
    const { region, scroller } = openSheet();
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Exit play mode (Esc)' })).toHaveFocus();
    fireEvent.click(scroller, { clientX: 195 });
    expect(toolbar()).toBeNull();
    expect(region).toHaveFocus();
  });

  it('Scales Play mode on touch: controls on demand work with a node child', () => {
    viewport(390, true);
    render(
      <PlayMode lines={[{ beats: 15, height: 200 }]} tempo={60} timeSig={[4, 4]} onExit={vi.fn()}>
        <div data-play-line="">scale</div>
      </PlayMode>,
    );
    const scroller = screen.getByTestId('play-scroller');
    // The card that says what a tap does opens with it; a tap anywhere only closes it.
    expect(touchCard()).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start playing' }));
    expect(touchCard()).toBeNull();
    expect(toolbar()).toBeNull();
    fireEvent.click(scroller, { clientX: 195 });
    expect(toolbar()).toBeInTheDocument();
    expect(screen.getByText('scale')).toBeInTheDocument();
  });

  it('opens with a card that says what a tap does; a tap anywhere closes it and turns no page', () => {
    viewport(390, true);
    render(
      <PlayMode lines={[{ beats: 15, height: 200 }]} tempo={60} timeSig={[4, 4]} onExit={vi.fn()}>
        <div data-play-line="">scale</div>
      </PlayMode>,
    );
    const card = touchCard()!;
    expect([...card.querySelectorAll('li')].map(li => li.textContent)).toEqual([
      'Previous pageTap the left side', 'Next pageTap the right side', 'Controls and ExitTap the middle', 'ScrollSwipe up or down',
    ]);
    const scroller = screen.getByTestId('play-scroller');
    const scrollTo = vi.fn();
    scroller.scrollTo = scrollTo as unknown as typeof scroller.scrollTo;
    size(scroller, 3000, 800, 1000);
    // A layer over the whole screen takes the tap: it closes the card and turns no page.
    fireEvent.click(screen.getByRole('button', { name: 'Start playing' }));
    expect(touchCard()).toBeNull();
    expect(scrollTo).not.toHaveBeenCalled();
    // The ? button in the controls brings it back where no keyboard is known; Esc closes it and stays in Play mode.
    fireEvent.click(scroller, { clientX: 195 });
    fireEvent.click(within(toolbar()!).getByRole('button', { name: '? How to use Play mode' }));
    expect(touchCard()).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('region', { name: 'Play mode' }), { key: 'Escape' });
    expect(touchCard()).toBeNull();
    expect(screen.getByRole('region', { name: 'Play mode' })).toBeInTheDocument();
  });

  it('"Don\'t show this" keeps the card closed when Play mode next opens; the ? button still shows it', () => {
    viewport(390, true);
    const open = () => render(
      <PlayMode lines={[{ beats: 15, height: 200 }]} tempo={60} timeSig={[4, 4]} onExit={vi.fn()}>
        <div data-play-line="">scale</div>
      </PlayMode>,
    );
    open();
    const option = within(touchCard()!).getByRole('checkbox', { name: /Don't show this when Play mode opens/ });
    expect(option).not.toBeChecked();
    fireEvent.click(option);
    // Ticking the box does not close the card, and stores the choice on this device.
    expect(touchCard()).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('fingerscore.playmode')!)).toEqual({ hideTouchCard: true });
    cleanup();
    open();
    expect(touchCard()).toBeNull();
    fireEvent.click(screen.getByTestId('play-scroller'), { clientX: 195 });
    fireEvent.click(within(toolbar()!).getByRole('button', { name: '? How to use Play mode' }));
    const again = within(touchCard()!).getByRole('checkbox', { name: /Don't show this/ });
    expect(again).toBeChecked();
    fireEvent.click(again);
    cleanup();
    open();
    expect(touchCard()).toBeInTheDocument();
  });

  it('opens with no card on the desktop', () => {
    viewport(1280, false);
    render(
      <PlayMode lines={[{ beats: 15, height: 200 }]} tempo={60} timeSig={[4, 4]} onExit={vi.fn()}>
        <div data-play-line="">scale</div>
      </PlayMode>,
    );
    expect(touchCard()).toBeNull();
  });
});
