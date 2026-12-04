import { derive } from './derive';
import { DEFAULT_PREFS } from './transpose';
import { layoutSheet } from '../render/sheetLayout';
import { mkDoc, type BarSpec } from '../test/helpers';
import {
  READ_AT, SCALE_TEMPO, beatPattern, clampTempo, sheetLines, fullLineBeats, leadIn, systemAt, systemBeats, fitZoom, touchFormat, touchPaperWidth, defaultZoom, ZOOM, shownZoom, zoomBelow, clampZoom, lineSeconds, pageCount, pageNumber, scrollSpeed, speedLabel, stepZoom, tempoRange, turnTarget,
} from './playMode';
import type { TimeSig } from './types';
import { DESKTOP_FORMAT, NARROW_FORMAT } from '../render/layout';

const bars = (n: number, ticks: number): BarSpec[] => Array.from({ length: n }, () => ({ ev: [[67, ticks]] }));

describe('play mode maths', () => {
  const beatsOf = (doc: ReturnType<typeof mkDoc>) => systemBeats(doc, layoutSheet(doc, derive(doc, DEFAULT_PREFS)).systems);

  it('counts the quarter-note beats of every line', () => {
    // Nine bars of 4/4: two lines of four bars and a last line with one.
    expect(beatsOf(mkDoc(bars(9, 48)))).toEqual([16, 16, 4]);
    expect(beatsOf(mkDoc(bars(8, 36), [6, 8]))).toEqual([12, 12]);
  });

  it('gives every system of a sheet its beats and the layout\'s system height', () => {
    const doc = mkDoc(bars(9, 48));
    const layout = layoutSheet(doc, derive(doc, DEFAULT_PREFS));
    expect(sheetLines(doc, layout.systems, layout.systemHeight)).toEqual([16, 16, 4].map(beats => ({ beats, height: layout.systemHeight })));
  });

  it('paces a scale at one note per beat: a full line of 15 notes takes 15 s at ♩ = 60', () => {
    expect(lineSeconds(15, SCALE_TEMPO)).toBe(15);
    expect(speedLabel(15, SCALE_TEMPO / 2, SCALE_TEMPO)).toBe('♩ = 30 · 50% · 1 line / 30 s');
  });

  it('names the pace by a full line, whatever a short last line holds', () => {
    expect(fullLineBeats([16, 16, 4])).toBe(16);
    expect(fullLineBeats([13, 16, 16, 16, 4])).toBe(16);
    expect(fullLineBeats([])).toBe(0);
  });

  it('finds the line at a height on the sheet', () => {
    // First line starts 200 px down, lines are 290 px apart, three lines.
    expect(systemAt(0, 200, 290, 3)).toBe(0);      // above the first line: the first line's pace
    expect(systemAt(200, 200, 290, 3)).toBe(0);
    expect(systemAt(489, 200, 290, 3)).toBe(0);
    expect(systemAt(490, 200, 290, 3)).toBe(1);
    expect(systemAt(5000, 200, 290, 3)).toBe(2);   // below the last line: the last line's pace
    expect(systemAt(100, 0, 0, 3)).toBe(0);        // nothing measured
    expect(systemAt(100, 0, 290, 0)).toBe(0);
  });

  it('holds the scroll until the music reaches the reading line, 35 % down the screen', () => {
    expect(READ_AT).toBe(0.35);
    expect(leadIn(1000)).toBe(350);
    expect(leadIn(0)).toBe(0);
  });

  it('limits the tempo to 25–150 % of the sheet, within 20–300', () => {
    expect(tempoRange(120)).toEqual({ min: 30, max: 180 });
    expect(tempoRange(60)).toEqual({ min: 20, max: 90 });
    expect(tempoRange(240)).toEqual({ min: 60, max: 300 });
  });

  it('clamps a stored tempo', () => {
    expect(clampTempo(96, 120)).toBe(96);
    expect(clampTempo(96.4, 120)).toBe(96);
    expect(clampTempo(500, 120)).toBe(180);
    expect(clampTempo(5, 120)).toBe(30);
    expect(clampTempo('x', 120)).toBe(120);
    expect(clampTempo(null, 120)).toBe(120);
    expect(clampTempo(NaN, 120)).toBe(120);
  });

  it('gives a line 9.6 s at ♩ = 100, twice that at ♩ = 50', () => {
    expect(lineSeconds(16, 100)).toBeCloseTo(9.6);
    expect(lineSeconds(16, 50)).toBeCloseTo(19.2);
  });

  it('scrolls one zoomed system per line time at the BPM', () => {
    expect(scrollSpeed(16, 100, 125, 290)).toBeCloseTo((290 * 1.25) / 9.6);
    expect(scrollSpeed(16, 50, 125, 290)).toBeCloseTo((290 * 1.25) / 19.2);
    expect(scrollSpeed(0, 100, 125, 290)).toBe(0);
    // a sheet with marks has taller systems: one system per line time at the layout's height
    expect(scrollSpeed(16, 100, 125, 320)).toBeCloseTo((320 * 1.25) / 9.6);
  });

  it.each([
    [[4, 4], 4, 1], [[3, 4], 3, 1], [[2, 4], 2, 1], [[6, 8], 2, 1.5], [[2, 2], 2, 2],
  ] as const)('counts %j in %i beats of %f quarters', (ts, perBar, quarters) => {
    expect(beatPattern(ts as unknown as TimeSig)).toEqual({ perBar, quarters });
  });

  it('counts pages of 88 % of the visible height', () => {
    expect(pageCount(1000, 1000)).toBe(1);
    expect(pageCount(2760, 1000)).toBe(3);
    expect(pageCount(0, 0)).toBe(1);
    expect(pageNumber(0, 2760, 1000)).toBe(1);
    expect(pageNumber(880, 2760, 1000)).toBe(2);
    expect(pageNumber(1760, 2760, 1000)).toBe(3);
    expect(pageNumber(5000, 2760, 1000)).toBe(3);
    expect(pageNumber(0, 0, 0)).toBe(1);
  });

  it('shows the last page at the end of the sheet', () => {
    // 11119 px to scroll, turns of 675.84 px: 16 full turns and a short one to the end
    expect(pageCount(11887, 768)).toBe(18);
    expect(pageNumber(11119, 11887, 768)).toBe(18);
    expect(pageNumber(16 * 0.88 * 768, 11887, 768)).toBe(17);
    expect(pageNumber(11118.6, 11887, 768)).toBe(18); // a scrollTop a fraction of a pixel short of the end
  });

  it('does not count a last turn of a few pixels as a page', () => {
    // 1780 px to scroll, turns of 880 px: the 20 px left after two turns join the page before
    expect(pageCount(2780, 1000)).toBe(3);
    expect(turnTarget(880, 2780, 1000, 1)).toBe(1780);
    expect(pageNumber(1780, 2780, 1000)).toBe(3);
    expect(pageCount(1030, 1000)).toBe(1);
  });

  it('turns by 88 % and stops at both ends', () => {
    expect(turnTarget(0, 2760, 1000, 1)).toBe(880);
    expect(turnTarget(1700, 2760, 1000, 1)).toBe(1760);
    expect(turnTarget(100, 2760, 1000, -1)).toBe(0);
  });

  it('turns back from the end to the start of the page before', () => {
    // 1890 px to scroll: pages start at 0, 880 and 1760, the last page at the end
    expect(pageCount(2890, 1000)).toBe(4);
    expect(turnTarget(1890, 2890, 1000, -1)).toBe(1760);
    expect(pageNumber(1760, 2890, 1000)).toBe(3);
  });

  it('turns from a scrolled position to the next page start', () => {
    // a wheel left the sheet between the starts of page 2 (880) and page 3 (1760)
    expect(turnTarget(1000, 2760, 1000, 1)).toBe(1760);
    expect(turnTarget(1000, 2760, 1000, -1)).toBe(880);
    expect(pageNumber(1000, 2760, 1000)).toBe(2);
  });

  it('shows every page in order, forward and back, whatever the sizes', () => {
    // Browsers round scrollTop: to whole pixels, or to half pixels on a high-density screen.
    const roundings = [(x: number) => Math.round(x), (x: number) => Math.round(x * 2) / 2];
    const wrong: string[] = [];
    for (const round of roundings) {
      for (let scrollHeight = 3000; scrollHeight <= 15000; scrollHeight += 53) {
        for (let clientHeight = 400; clientHeight <= 2000; clientHeight += 41) {
          const of = pageCount(scrollHeight, clientHeight);
          const shown: number[] = [];
          let top = 0;
          for (let i = 0; i < of + 1; i++) {
            shown.push(pageNumber(top, scrollHeight, clientHeight));
            const next = round(turnTarget(top, scrollHeight, clientHeight, 1));
            if (next - top >= clientHeight) wrong.push(`${scrollHeight}/${clientHeight}: a turn skips lines`);
            top = next;
          }
          for (let i = 0; i < of; i++) {
            top = round(turnTarget(top, scrollHeight, clientHeight, -1));
            shown.push(pageNumber(top, scrollHeight, clientHeight));
          }
          const expected = [...Array.from({ length: of }, (_, i) => i + 1), of, ...Array.from({ length: of }, (_, i) => Math.max(1, of - 1 - i))];
          if (shown.join() !== expected.join()) wrong.push(`${scrollHeight}/${clientHeight}: ${shown.join()}`);
        }
      }
    }
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  it('steps the zoom by 25 between 75 and 200', () => {
    expect(stepZoom(125, 1)).toBe(150);
    expect(stepZoom(200, 1)).toBe(200);
    expect(stepZoom(75, -1)).toBe(75);
  });

  it('caps the zoom at the width of the screen', () => {
    expect(fitZoom(964)).toBeCloseTo(100);        // 940 px of paper + 24 px of padding
    expect(fitZoom(1024)).toBeCloseTo(106.38, 1);
    expect(fitZoom(0)).toBe(Infinity);            // not measured yet: no cap
    expect(shownZoom(125, fitZoom(1024))).toBeCloseTo(106.38, 1);
    expect(shownZoom(100, fitZoom(1024))).toBe(100);
    expect(shownZoom(125, Infinity)).toBe(125);
  });

  it('fits a narrow paper by its own width', () => {
    expect(touchPaperWidth(DESKTOP_FORMAT)).toBe(892);
    expect(touchPaperWidth(NARROW_FORMAT)).toBe(462);
    expect(fitZoom(486, touchPaperWidth(NARROW_FORMAT))).toBeCloseTo(100);
  });

  it('holds as many whole bars per line as fit at the zoom', () => {
    const table: [number, number[]][] = [   // widths: phone upright, phone sideways, iPad portrait, iPad landscape
      [75, [2, 4, 4, 7]], [100, [1, 3, 3, 5]], [125, [1, 2, 2, 4]], [150, [1, 2, 2, 3]], [200, [1, 1, 1, 2]],
    ];
    for (const [zoom, bars] of table) {
      expect([390, 844, 820, 1180].map(w => touchFormat(w, zoom).maxBars)).toEqual(bars);
    }
    expect(touchFormat(390, 75)).toEqual({ systemWidth: 456, maxBars: 2 });
    expect(touchFormat(390, 200).maxBars).toBe(1);   // never fewer than one bar
    expect(touchFormat(0, 125)).toBe(NARROW_FORMAT); // width not known yet
  });

  it('fills the width at every zoom: the paper at that zoom is the width less the padding', () => {
    for (const w of [390, 844, 820, 1180]) {
      for (let zoom = ZOOM.min; zoom <= ZOOM.max; zoom += ZOOM.step) {
        const paper = (touchPaperWidth(touchFormat(w, zoom)) * zoom) / 100;
        expect(paper).toBeLessThanOrEqual(w - 24);
        expect(paper).toBeGreaterThan(w - 24 - zoom / 100 - 1e-6);   // rounding the system down loses under one zoomed px
      }
    }
  });

  it('opens at 75 % on a phone, 100 % on a tablet and 125 % on the desktop', () => {
    expect(defaultZoom('phone')).toBe(75);
    expect(defaultZoom('tabletPortrait')).toBe(100);
    expect(defaultZoom('tabletLandscape')).toBe(100);
    expect(defaultZoom('desktop')).toBe(125);
  });

  it('steps down from the size on screen to the next size on the grid', () => {
    expect(zoomBelow(125)).toBe(100);
    expect(zoomBelow(106.4)).toBe(100);
    expect(zoomBelow(100)).toBe(75);
    expect(zoomBelow(75)).toBe(75);
    expect(zoomBelow(40)).toBe(75);
  });

  it('falls back to the defaults for stored values it cannot use', () => {
    expect(clampZoom('x')).toBe(125);
    expect(clampZoom(300)).toBe(125);
    expect(clampZoom(150)).toBe(150);
    expect(clampZoom(undefined, 75)).toBe(75);   // the form factor's default
    expect(clampZoom(150, 75)).toBe(150);        // a stored zoom wins
  });

  it('labels the tempo with its share of the sheet tempo', () => {
    expect(speedLabel(16, 100, 100)).toBe('♩ = 100 · 100% · 1 line / 10 s');
    expect(speedLabel(16, 96, 120)).toBe('♩ = 96 · 80% · 1 line / 10 s');
    expect(speedLabel(16, 50, 100)).toBe('♩ = 50 · 50% · 1 line / 19 s');
    expect(speedLabel(16, 96, 120, 7.2)).toBe('♩ = 96 · 80% · starts in 8 s');
  });
});
