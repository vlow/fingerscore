import { derive } from '../../domain/derive';
import { DEFAULT_PREFS } from '../../domain/transpose';
import { DESKTOP_FORMAT, NARROW_FORMAT } from '../../render/layout';
import { layoutSheet } from '../../render/sheetLayout';
import { bar44of, mkDoc } from '../../test/helpers';
import { fitOf, systemTopOf, topBar } from './usePaperFit';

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
