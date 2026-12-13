import { expect, test, type Page } from '@playwright/test';
import { openSampleSheet, projectOf } from './touch-helpers';

// Play mode on touch: a tap on an edge turns the page, a tap in the middle shows the controls, Exit leaves.
test('Play mode: edge taps turn, a middle tap shows the controls, Exit leaves', async ({ page }, info) => {
  const phone = projectOf(info) === 'phone';
  await openSampleSheet(page);
  await page.getByRole('button', { name: 'Play mode' }).tap();
  const region = page.getByRole('region', { name: 'Play mode' });
  const scroller = page.getByTestId('play-scroller');
  const controls = page.getByRole('toolbar', { name: 'Play mode controls' });
  await expect(region).toBeVisible();
  // It opens with a card that says what a tap does; the first tap closes it and turns no page.
  const card = page.getByRole('dialog', { name: 'How to use Play mode' });
  await expect(card).toBeVisible();
  await expect(card.getByText('Tap the right side')).toBeVisible();
  await page.touchscreen.tap(page.viewportSize()!.width - 20, page.viewportSize()!.height / 2);
  await expect(card).toHaveCount(0);
  expect(await page.getByTestId('play-scroller').evaluate(el => el.scrollTop)).toBe(0);
  // The controls are away until a tap in the middle asks for them.
  await expect(controls).toHaveCount(0);
  await expect(region.getByText(/^Page 1 \/ \d+$/)).toHaveCount(0);

  const { width, height } = page.viewportSize()!;
  const edge = phone ? 1 / 3 : 0.25;
  const y = height / 2;
  const scrollTop = () => scroller.evaluate(el => el.scrollTop);
  expect(await scrollTop()).toBe(0);

  // The right edge turns forward; the left edge turns back.
  await page.touchscreen.tap(width * (1 - edge / 2), y);
  await expect.poll(scrollTop).toBeGreaterThan(height * 0.5);
  await page.touchscreen.tap(width * (edge / 2), y);
  await expect.poll(scrollTop).toBe(0);

  // The middle shows the controls, a second middle tap hides them.
  await page.touchscreen.tap(width / 2, y);
  await expect(controls).toBeVisible();
  await page.touchscreen.tap(width / 2, y);
  await expect(controls).toHaveCount(0);

  await page.touchscreen.tap(width / 2, y);
  await controls.getByRole('button', { name: /^Exit play mode/ }).tap();
  await expect(region).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Play mode' })).toBeVisible();
});

// The paper fills the width at the opening zoom (75 % on a phone, 100 % on a tablet); the zoom sets how many bars a line holds.
// A phone upright stops at 100 % (one bar), a tablet zooms on to 150 %.
const LARGER = { phone: 1, 'tablet-portrait': 2, 'tablet-landscape': 2 } as const;
const BARS_LARGER = { phone: 1, 'tablet-portrait': 2, 'tablet-landscape': 3 } as const;
const OPENING_BARS = { phone: 2, 'tablet-portrait': 3, 'tablet-landscape': 5 } as const;

test('Play mode: the paper fills the width and the line holds the bars that fit', async ({ page }, info) => {
  const project = projectOf(info);
  await openSampleSheet(page);
  await page.getByRole('button', { name: 'Play mode' }).tap();
  await page.getByRole('dialog', { name: 'How to use Play mode' }).getByRole('button', { name: 'Close' }).tap();
  const scroller = page.getByTestId('play-scroller');
  const zoomed = page.getByTestId('play-zoom');
  await expect(zoomed).toBeVisible();
  const widths = async () => ({ scroller: await scroller.evaluate(el => el.clientWidth), paper: (await zoomed.boundingBox())!.width });
  const { scroller: room, paper } = await widths();
  expect(Math.abs(paper - (room - 24))).toBeLessThanOrEqual(2);
  // The sample starts with a pickup bar numbered 0, so the second line's first number is the first line's bar count.
  const secondLineStart = Number(await scroller.locator('[data-testid="system"]').nth(1).locator('[data-bar-number]').first().textContent());
  expect(secondLineStart).toBe(OPENING_BARS[project]);
  // Larger steps keep the width and show fewer bars per line.
  await page.getByTestId('play-scroller').tap({ position: { x: room / 2, y: 300 } });
  for (let i = 0; i < LARGER[project]; i++) await page.getByRole('button', { name: 'A+ Larger' }).tap();
  await expect.poll(async () => Math.abs((await widths()).paper - (room - 24))).toBeLessThanOrEqual(2);
  const barsNow = async () => Number(await scroller.locator('[data-testid="system"]').nth(1).locator('[data-bar-number]').first().textContent());
  await expect.poll(barsNow).toBe(BARS_LARGER[project]);
});

/**
 * Whether the scale's paper stays inside the screen: no wider than its zoom box, the last line inside the paper, and
 * nothing to scroll sideways. A list of what is off; empty when all is in.
 */
async function scaleOverflow(page: Page): Promise<string[]> {
  return page.getByTestId('play-zoom').evaluate(zoom => {
    const off: string[] = [];
    const paper = zoom.querySelector('section[aria-label="Scale"]')!.getBoundingClientRect();
    const box = zoom.getBoundingClientRect();
    if (paper.width > box.width + 1) off.push(`paper ${paper.width} wider than its box ${box.width}`);
    const lines = zoom.querySelectorAll('[data-line-box]');
    const last = lines[lines.length - 1].getBoundingClientRect();
    if (last.right > paper.right + 1) off.push(`last line ends at ${last.right}, the paper at ${paper.right}`);
    for (const el of [zoom.parentElement!, zoom.closest('[data-testid="play-scroller"]')!]) {
      if (el.scrollWidth > el.clientWidth) off.push(`${el.className} scrolls sideways: ${el.scrollWidth} > ${el.clientWidth}`);
    }
    return off;
  });
}

// A scale in Play mode fills the width too; the zoom sets how many notes a line holds.
// Notes on a scale line (C major, whole range up and down): measured by running the test and reading the first line's
// screen-reader note list at the opening zoom and after one A+ step. A phone stops at one step.
const SCALE_OPENING_NOTES = { phone: 7, 'tablet-portrait': 13, 'tablet-landscape': 19 } as const;
const SCALE_LARGER_NOTES = { phone: 5, 'tablet-portrait': 10, 'tablet-landscape': 15 } as const;

test('Play mode on Scales: the paper fills the width and the notes per line follow the zoom', async ({ page }, info) => {
  const project = projectOf(info);
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('fingerscore.scales', JSON.stringify({ range: 'all', direction: 'updown' }));
  });
  await page.goto('/scales');
  await page.getByRole('button', { name: 'Play mode' }).tap();
  await page.getByRole('dialog', { name: 'How to use Play mode' }).getByRole('button', { name: 'Close' }).tap();
  const scroller = page.getByTestId('play-scroller');
  const zoomed = page.getByTestId('play-zoom');
  await expect(zoomed).toBeVisible();
  const room = await scroller.evaluate(el => el.clientWidth);
  const fills = async () => Math.abs((await zoomed.boundingBox())!.width - (room - 24));
  expect(await fills()).toBeLessThanOrEqual(2);
  // The first line's notes, read from its screen-reader text.
  const notesOnFirstLine = async () => (await scroller.locator('[data-line-box] p').first().textContent())!.split(', ').length;
  expect(await notesOnFirstLine()).toBe(SCALE_OPENING_NOTES[project]);
  expect(await scaleOverflow(page)).toEqual([]);
  await page.getByTestId('play-scroller').tap({ position: { x: room / 2, y: 300 } });
  await page.getByRole('button', { name: 'A+ Larger' }).tap();
  await expect.poll(fills).toBeLessThanOrEqual(2);
  await expect.poll(notesOnFirstLine).toBe(SCALE_LARGER_NOTES[project]);
  await expect.poll(() => scaleOverflow(page)).toEqual([]);
});

// Turning the device in a scale's Play mode: the notes per line follow the new width and the paper still fills it.
// (A sheet keeps its reading position through a change of line format; a scale does not yet: its Play mode has no layout to restore from.)
test('Play mode on Scales: a rotation re-lays the lines and the paper fills the width', async ({ page }, info) => {
  const project = projectOf(info);
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('fingerscore.scales', JSON.stringify({ range: 'all', direction: 'updown' }));
  });
  await page.goto('/scales');
  await page.getByRole('button', { name: 'Play mode' }).tap();
  await page.getByRole('dialog', { name: 'How to use Play mode' }).getByRole('button', { name: 'Close' }).tap();
  const scroller = page.getByTestId('play-scroller');
  const zoomed = page.getByTestId('play-zoom');
  await expect(zoomed).toBeVisible();
  const notesOnFirstLine = async () => (await scroller.locator('[data-line-box] p').first().textContent())!.split(', ').length;
  const fills = async () => Math.abs((await zoomed.boundingBox())!.width - ((await scroller.evaluate(el => el.clientWidth)) - 24));
  expect(await fills()).toBeLessThanOrEqual(2);
  expect(await scaleOverflow(page)).toEqual([]);
  const before = await notesOnFirstLine();

  // A phone turned sideways stays a phone; a tablet changes between landscape and portrait.
  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({ width: height, height: width });
  await expect.poll(notesOnFirstLine, `notes on the first line change from ${before} (${project})`).not.toBe(before);
  await expect.poll(fills).toBeLessThanOrEqual(2);
  await expect.poll(() => scaleOverflow(page)).toEqual([]);
});
