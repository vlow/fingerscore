import { expect, test } from '@playwright/test';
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
