import { derive } from '../../domain/derive';
import { DEFAULT_PREFS } from '../../domain/transpose';
import { DESKTOP_FORMAT, NARROW_FORMAT } from '../../render/layout';
import { layoutSheet } from '../../render/sheetLayout';
import { bar44of, mkDoc } from '../../test/helpers';
import { act, renderHook } from '@testing-library/react';
import { barAtTop, scrollYFor, systemTopOf, topBar } from '../../render/readingPosition';
import { fitOf, usePaperFit } from './usePaperFit';

const doc16 = () => mkDoc(Array.from({ length: 16 }, () => bar44of(12, 12, 12, 12)));
const lay = (format: typeof DESKTOP_FORMAT) => { const doc = doc16(); return layoutSheet(doc, derive(doc, DEFAULT_PREFS), {}, format); };
const holding = (L: ReturnType<typeof lay>, bar: number) => L.systems.find(s => s.bars.some(b => b.bar === bar))!;

describe('fitOf', () => {
  it('picks the narrow format and scales to the width', () => {
    expect(fitOf(326)).toEqual({ format: NARROW_FORMAT, zoom: 326 / 430 });
  });
  it('picks the desktop format from 480 px', () => {
    expect(fitOf(790)).toEqual({ format: DESKTOP_FORMAT, zoom: 790 / 860 });
  });
  it('never zooms in: a wider room keeps 1:1 and fills the width with more bars a line', () => {
    expect(fitOf(860)).toEqual({ format: DESKTOP_FORMAT, zoom: 1 });
    expect(fitOf(1000)).toEqual({ format: { systemWidth: 1000, maxBars: 4 }, zoom: 1 });
    // iPad landscape with the sidebar and the inspector hidden: 1180 - 2 x 24 column padding - 2 x 16 paper padding.
    expect(fitOf(1100.6)).toEqual({ format: { systemWidth: 1100, maxBars: 5 }, zoom: 1 });
  });
});

describe('topBar and systemTopOf', () => {
  it('round-trip to the first bar of the system', () => {
    const L = lay(NARROW_FORMAT);
    const sys = holding(L, 9);
    expect(sys.bars.length).toBeGreaterThan(0);
    expect(topBar(L, systemTopOf(L, 9, 0.76), 0.76)).toBe(sys.bars[0].bar);
  });
  it('re-layout keeps the reading position', () => {
    const desktop = lay(DESKTOP_FORMAT);
    const bar = topBar(desktop, desktop.systems[2].y * 0.9, 0.9);
    expect(bar).toBe(desktop.systems[2].bars[0].bar);
    const narrow = lay(NARROW_FORMAT);
    const top = systemTopOf(narrow, bar, 0.76);
    expect(topBar(narrow, top, 0.76)).toBe(holding(narrow, bar).bars[0].bar);
  });
  it('clamps to the first and last system', () => {
    const L = lay(NARROW_FORMAT);
    expect(topBar(L, -50, 1)).toBe(L.systems[0].bars[0].bar);
    expect(topBar(L, 1e9, 1)).toBe(L.systems[L.systems.length - 1].bars[0].bar);
    expect(systemTopOf(L, 9999, 1)).toBe(L.systems[L.systems.length - 1].y);
  });
});

describe('barAtTop and scrollYFor, below a sticky top bar', () => {
  const L = lay(NARROW_FORMAT);
  const second = L.systems[2];
  it('read the system just under the bar, not the one hidden behind it', () => {
    // The wrapper starts at 100; the window is scrolled so that system 2's top sits right under an 88 px bar.
    const scrollY = 100 + second.y - 88;
    expect(barAtTop(L, scrollY, 100, 88, 1)).toBe(second.bars[0].bar);
    // Without the bar's height the same scroll reads the system above.
    expect(barAtTop(L, scrollY, 100, 0, 1)).toBe(L.systems[1].bars[0].bar);
  });
  it('are null while the visible top is above the systems', () => {
    expect(barAtTop(L, 0, 300, 88, 1)).toBeNull();
  });
  it('restore puts the system just under the bar', () => {
    expect(scrollYFor(L, second.bars[0].bar, 100, 88, 1)).toBe(100 + second.y - 88);
    expect(barAtTop(L, scrollYFor(L, second.bars[0].bar, 100, 88, 0.8), 100, 88, 0.8)).toBe(second.bars[0].bar);
  });
});

describe('usePaperFit', () => {
  type Callback = (entries: { contentRect: { width: number } }[]) => void;
  let callback: Callback;
  const original = globalThis.ResizeObserver;
  beforeEach(() => {
    globalThis.ResizeObserver = class { constructor(cb: Callback) { callback = cb; } observe() {} disconnect() {} } as unknown as typeof ResizeObserver;
  });
  afterEach(() => { globalThis.ResizeObserver = original; });

  const setup = (width: number, enabled = true) => {
    const el = document.createElement('div');
    Object.defineProperty(el, 'clientWidth', { value: width });
    const ref = { current: el };
    let renders = 0;
    const view = renderHook(() => { renders++; return usePaperFit(ref, enabled); });
    return { view, renders: () => renders };
  };

  it('fits the initial content width less the touch padding, then follows resizes', () => {
    const { view } = setup(358);
    expect(view.result.current).toEqual({ format: NARROW_FORMAT, zoom: 0.76 });
    act(() => callback([{ contentRect: { width: 822 } }]));
    expect(view.result.current).toEqual({ format: DESKTOP_FORMAT, zoom: 0.92 });
  });
  it('does not re-render for a width inside the same zoom step', () => {
    const { view, renders } = setup(358);
    const before = renders();
    act(() => callback([{ contentRect: { width: 359 } }]));
    expect(renders()).toBe(before);
    expect(view.result.current.zoom).toBe(0.76);
  });
  it('is the desktop format at zoom 1 when disabled', () => {
    expect(setup(358, false).view.result.current).toEqual({ format: DESKTOP_FORMAT, zoom: 1 });
  });
});
