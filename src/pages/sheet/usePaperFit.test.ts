import { derive } from '../../domain/derive';
import { DEFAULT_PREFS } from '../../domain/transpose';
import { DESKTOP_FORMAT, NARROW_FORMAT } from '../../render/layout';
import { layoutSheet } from '../../render/sheetLayout';
import { bar44of, mkDoc } from '../../test/helpers';
import { act, renderHook } from '@testing-library/react';
import { systemTopOf, topBar } from '../../render/readingPosition';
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
  it('never zooms in', () => {
    expect(fitOf(1000).zoom).toBe(1);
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
