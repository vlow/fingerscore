import { expect, test, type Page } from '@playwright/test';
import { enterApp, projectOf } from './touch-helpers';

/**
 * Speed on a long sheet (design 8): a slow phone, simulated by slowing the CPU. Time from the tap that makes the sheet to
 * its first system on the screen, and the time of the frames while the page scrolls through the whole sheet. The
 * numbers go to the log. Two bars to a line double the systems, so the phone is the project that can fall short.
 */
const FIRST_SYSTEM_LIMIT_MS = 1000;
/** The test fails at twice the design's limit: a loaded CI machine must not fail the run, a real slowdown must. */
const FAIL_AT_MS = 2 * FIRST_SYSTEM_LIMIT_MS;
/**
 * The slow phone is the reference machine (an Apple silicon Mac) with its CPU slowed 4 times. The reference runs
 * `benchmark` in REFERENCE_MS; a machine that takes longer is slowed less, one that is faster more, so every machine
 * simulates the same phone. A CI machine is several times slower than the reference: slowed 4 times as well, it would
 * stand for a phone far slower than any that runs the app.
 */
const THROTTLE = 4;
const REFERENCE_MS = 25;
const THROTTLE_RANGE = { min: 1, max: 8 } as const;

/** A fixed piece of work, objects, sorting, JSON and DOM, like the app's own: the median of seven runs, in ms. */
function benchmark(): number {
  const runs: number[] = [];
  for (let r = 0; r < 7; r++) {
    const t0 = performance.now();
    const rows: { id: string; x: number; label: string }[] = [];
    for (let i = 0; i < 60000; i++) rows.push({ id: `n${i}`, x: (i * 7919) % 1000, label: 'abc'.repeat(i % 5) });
    rows.sort((a, b) => a.x - b.x || a.id.localeCompare(b.id));
    JSON.parse(JSON.stringify(rows));
    const box = document.createElement('div');
    for (let i = 0; i < 1500; i++) { const e = document.createElement('span'); e.textContent = String(i); box.appendChild(e); }
    document.body.appendChild(box);
    box.getBoundingClientRect();
    box.remove();
    runs.push(performance.now() - t0);
  }
  runs.sort((a, b) => a - b);
  return runs[3];
}

/**
 * An ABC tune of `bars` bars of four quarter notes, over a second part of whole notes: with two parts the touch New sheet
 * shows Choose a part, whose "Make the sheet from" the test taps.
 */
function abcOf(bars: number): string {
  // Four bars of each part a line, the parts in turn.
  const lines = '[V:1] C D E F | G A B c | d c B A | G F E D |\n[V:2] C,4 | G,,4 | C,4 | G,,4 |\n';
  return ['X:1', 'T:Long', 'M:4/4', 'L:1/4', 'Q:1/4=100', 'V:1', 'V:2', 'K:C', lines.repeat(bars / 4)].join('\n');
}

/** Slows the CPU so this machine runs like the slow phone (see THROTTLE); returns the rate it set. */
async function throttle(page: Page): Promise<number> {
  const ms = await page.evaluate(benchmark);
  const rate = Math.min(THROTTLE_RANGE.max, Math.max(THROTTLE_RANGE.min, Math.round((THROTTLE * REFERENCE_MS / ms) * 10) / 10));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  console.log(`SPEED calibration: benchmark ${Math.round(ms)} ms (reference ${REFERENCE_MS} ms), CPU slowed ${rate}x`);
  return rate;
}

/** Taps "Make the sheet" and returns the milliseconds until the first system exists on the page. */
async function timeToFirstSystem(page: Page): Promise<number> {
  await page.evaluate(() => {
    const w = window as unknown as { __first: Promise<number> };
    w.__first = new Promise(resolve => {
      document.addEventListener('click', () => {
        const t0 = performance.now();
        const done = () => resolve(performance.now() - t0);
        if (document.querySelector('[data-testid=system]')) return done();
        new MutationObserver((_, o) => { if (document.querySelector('[data-testid=system]')) { o.disconnect(); done(); } })
          .observe(document.body, { childList: true, subtree: true });
      }, { capture: true, once: true });
    });
  });
  await page.getByRole('button', { name: /Make the sheet from/ }).tap();
  return page.evaluate(() => (window as unknown as { __first: Promise<number> }).__first);
}

/** Scrolls the whole sheet at 60 px a frame and returns the 95th percentile and the longest frame, in ms. */
async function scrollFrames(page: Page): Promise<{ p95: number; max: number; frames: number }> {
  await expect(page.getByTestId('system').first()).toBeVisible();
  return page.evaluate(() => new Promise<{ p95: number; max: number; frames: number }>(resolve => {
    const times: number[] = [];
    let last = performance.now();
    const step = () => {
      const now = performance.now();
      times.push(now - last);
      last = now;
      const el = document.scrollingElement!;
      el.scrollTop += 60;
      if (el.scrollTop + el.clientHeight < el.scrollHeight - 1 && times.length < 600) requestAnimationFrame(step);
      else {
        const sorted = [...times].sort((a, b) => a - b);
        resolve({ p95: Math.round(sorted[Math.floor(sorted.length * 0.95)]!), max: Math.round(sorted[sorted.length - 1]!), frames: times.length });
      }
    };
    requestAnimationFrame(step);
  }));
}


test.describe('long sheets on a slow phone', () => {
  test.beforeEach(({}, info) => { test.skip(projectOf(info) !== 'phone', 'the phone doubles the systems'); });

  test('the longest sample', async ({ page }) => {
    await enterApp(page);
    await page.getByRole('button', { name: 'Try a sample' }).tap();
    const rate = await throttle(page);
    const first = await timeToFirstSystem(page);
    const frames = await scrollFrames(page);
    console.log(`SPEED sample: first system ${Math.round(first)} ms, scroll frames p95 ${frames.p95} ms, longest ${frames.max} ms, ${frames.frames} frames, CPU ${rate}x slower`);
    expect(first, `first system within ${FAIL_AT_MS} ms (the design's limit is ${FIRST_SYSTEM_LIMIT_MS} ms)`).toBeLessThan(FAIL_AT_MS);
  });

  test('a sheet of 200 bars', async ({ page }) => {
    await enterApp(page);
    await page.getByRole('button', { name: 'Import a song' }).tap();
    await page.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ }).getByLabel('Choose from Files')
      .setInputFiles({ name: 'long.abc', mimeType: 'text/plain', buffer: Buffer.from(abcOf(200)) });
    const rate = await throttle(page);
    const first = await timeToFirstSystem(page);
    const frames = await scrollFrames(page);
    const systems = await page.getByTestId('system').count();
    console.log(`SPEED 200 bars: first system ${Math.round(first)} ms, ${systems} systems, scroll frames p95 ${frames.p95} ms, longest ${frames.max} ms, ${frames.frames} frames, CPU ${rate}x slower`);
    expect(first, `first system within ${FAIL_AT_MS} ms (the design's limit is ${FIRST_SYSTEM_LIMIT_MS} ms)`).toBeLessThan(FAIL_AT_MS);
  });
});
