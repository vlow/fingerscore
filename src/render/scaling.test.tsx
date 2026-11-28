import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { derive } from '../domain/derive';
import { DEFAULT_PREFS } from '../domain/transpose';
import { mkDoc, type EvSpec } from '../test/helpers';
import { instrumented } from '../test/timing';
import { layoutSheet } from './sheetLayout';
import { Paper } from './Paper';

/** `bars` bars of 4/4, each 24 triplet sixteenths: eight groups of three. */
function tripletSixteenths(bars: number) {
  const ev: EvSpec[] = Array.from({ length: 24 }, (_, i) => [60 + (i % 7), 2]);
  return mkDoc(Array.from({ length: bars }, () => ({ ev })));
}

/** A drawing of `bars` bars: what it takes to lay out and render the whole Paper once. */
function drawing(bars: number): () => void {
  const doc = tripletSixteenths(bars);
  const derived = derive(doc, DEFAULT_PREFS);
  return () => {
    const layout = layoutSheet(doc, derived);
    renderToStaticMarkup(
      <Paper doc={doc} derived={derived} layout={layout} playingId={null}
        selectedId={null} onSelect={() => {}} onTitle={() => {}} onSubtitle={() => {}} />,
    );
  };
}

// The garbage collector, callable from the test: rendering keeps its whole output in memory until it ends, so
// collections grow with the sheet, and one left over from the previous drawing would land on whichever comes next.
setFlagsFromString('--expose-gc');
const collect = runInNewContext('gc') as () => void;

/** Milliseconds for one call, started on a collected heap. */
function time(draw: () => void): number {
  collect();
  const t0 = performance.now();
  draw();
  return performance.now() - t0;
}

/**
 * The best time of each drawing over `rounds` rounds that take turns: the two sizes share the machine's load, so a busy
 * moment on a shared CI runner slows one round of both, not only the larger one, and the best of each leaves it out.
 */
function bestTimes(draws: (() => void)[], rounds: number): number[] {
  const best = draws.map(() => Infinity);
  for (let k = 0; k < rounds; k++) draws.forEach((draw, i) => { best[i] = Math.min(best[i], time(draw)); });
  return best;
}

describe('drawing time', () => {
  // A wall-clock budget: the plain `npm test` run enforces it; coverage makes the code about three times slower.
  it.skipIf(instrumented)('300 bars of triplet sixteenths take less than twice the time of 150 bars, plus 250 ms', () => {
    time(drawing(20));   // warm up
    const [t150, t300] = bestTimes([drawing(150), drawing(300)], 3);
    expect(t300, `150 bars ${t150.toFixed(0)} ms, 300 bars ${t300.toFixed(0)} ms`).toBeLessThan(2 * t150 + 250);
  }, 60000);
});
