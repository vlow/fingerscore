import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fingerTag } from './fingers';
import { InstrumentDrawing } from './InstrumentDrawing';
import { MODELS } from './models';

const sax = MODELS.sax;
const events = { onActive: () => undefined, onPick: () => undefined };
/** A key a finger presses: pressed, it gets a finger tag in the views that show it. */
const firstKey = sax.keys.find(k => fingerTag(k.finger) !== null)!.id;
const draw = (only?: string) => render(
  <InstrumentDrawing model={sax} pressed={new Map([[firstKey, 1]])} shown={null} events={events} only={only} />,
);
const labels = (c: HTMLElement) => [...c.querySelectorAll('svg > g[data-view] > text')].map(t => t.textContent);

/** Draws every canvas `px` CSS px wide, as a narrow or wide panel would. */
function drawnAt(px: number) {
  vi.spyOn(SVGSVGElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: px, height: px, top: 0, left: 0, right: px, bottom: px, x: 0, y: 0, toJSON: () => ({}) });
  vi.stubGlobal('ResizeObserver', class { observe() { /* the first measure runs without it */ } disconnect() { /* nothing to stop */ } });
}

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('InstrumentDrawing text', () => {
  it('labels every view when it draws them all', () => {
    expect(labels(draw().container)).toEqual(sax.views.map(v => v.label));
  });

  it('leaves out the label of one view when a view switch beside it names it', () => {
    expect(labels(draw(sax.views[0].id).container)).toEqual([]);
  });

  it('grows the labels and the finger tags on a canvas drawn small, so they keep their size on screen', () => {
    drawnAt(640 * 0.4);
    const { container } = draw();
    const label = container.querySelector('svg > g[data-view] > text')!;
    // 13 px on screen at 0.4 px a unit: 32.5 units, against 14 at full size.
    expect(Number(label.getAttribute('font-size'))).toBeCloseTo(32.5, 1);
  });

  it('grows the finger tags by as much as the canvas is drawn small, to 11 px on screen', () => {
    // One view without a label, so the instrument keeps its scale and only the tags change.
    const tagSize = (px: number) => {
      drawnAt(px);
      const sizes = sax.views.flatMap(v => {
        const { container, unmount } = draw(v.id);
        const found = [...container.querySelectorAll('[data-tag] text')].map(t => Number(t.getAttribute('font-size')));
        unmount();
        return found;
      });
      vi.restoreAllMocks();
      return sizes[0];
    };
    // Drawn 1.5 times its size, 10 units read 15 px: no growth. At 0.4 px a unit they grow 11 / (10 × 0.4) = 2.75 times.
    const full = tagSize(340 * 1.5);
    const small = tagSize(340 * 0.4);
    expect(full).toBeGreaterThan(0);
    expect(small / full).toBeCloseTo(2.75, 2);
  });

  it('keeps the full-size text on a canvas drawn at full size', () => {
    drawnAt(640);
    const label = draw().container.querySelector('svg > g[data-view] > text')!;
    expect(Number(label.getAttribute('font-size'))).toBe(14);
  });
});
