import { expect, test } from '@playwright/test';
import { fitsWidth, openSampleSheet, projectOf } from './touch-helpers';

const WIDTH = { phone: 390, 'tablet-landscape': 1180, 'tablet-portrait': 820 } as const;

// The first test of each touch project: the emulated device gets the form factor the project is named for.
test('form factor: the project gets the layout it is named for', async ({ page }, info) => {
  const project = projectOf(info);
  // A text page: "/" shows the landing page on a first visit, and the Sheets home on a tablet brings its own toolbar.
  await page.goto('/terms');
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'coarse pointer').toBe(true);
  expect(await page.evaluate(() => innerWidth)).toBe(WIDTH[project]);
  const size = page.viewportSize()!;
  if (project === 'phone') {
    // Phone: the tab bar lies along the bottom edge.
    const box = (await page.getByRole('navigation', { name: 'Main' }).boundingBox())!;
    expect(box.y + box.height).toBeGreaterThan(size.height - 2);
    expect(box.width).toBeGreaterThan(size.width - 2);
  } else {
    // Tablet, both orientations: the sidebar is closed until the button opens it over the page, at the left edge.
    const sidebar = page.getByRole('complementary', { name: 'Sidebar' });
    await expect(sidebar).toBeHidden();
    await page.getByRole('button', { name: 'Show sidebar' }).tap();
    const box = (await sidebar.boundingBox())!;
    expect(box.x).toBeLessThan(2);
    expect(box.height).toBeGreaterThan(size.height - 2);
  }
});

test('the sample sheet does not scroll sideways, and a tap on a note shows its fingering', async ({ page }, info) => {
  const project = projectOf(info);
  await openSampleSheet(page);
  expect(await fitsWidth(page)).toBe(true);

  await page.locator('[data-hit]').nth(5).tap();
  await expect(page.locator('[data-ev][data-selected="true"]')).toHaveCount(1);
  if (project === 'phone') {
    await expect(page.getByRole('dialog', { name: / · fingering$/ })).toBeVisible();
  } else {
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    await expect(inspector).toBeVisible();
    await expect(inspector.getByText('No note selected')).toHaveCount(0);
  }
  expect(await fitsWidth(page)).toBe(true);
});

test('the key steppers change the key', async ({ page }, info) => {
  await openSampleSheet(page);
  let scope = page.getByRole('complementary', { name: 'Inspector' });
  if (projectOf(info) === 'phone') {
    await page.getByRole('group', { name: 'Sheet tools' }).getByRole('button', { name: 'Key' }).tap();
    scope = page.getByRole('dialog', { name: 'Key' });
  } else {
    // The tablet's inspector folds the key to one line: open it.
    await scope.locator('summary', { hasText: /^Key(?!s)/ }).tap();
  }
  const read = () => scope.getByRole('combobox', { name: /^(You read|Key)/ }).first().evaluate(el => (el as HTMLSelectElement).selectedOptions[0].text);
  const before = await read();
  await scope.getByRole('button', { name: 'One semitone up' }).tap();
  await expect.poll(read).not.toBe(before);
  await scope.getByRole('button', { name: 'One semitone down' }).tap();
  await expect.poll(read).toBe(before);
});

test('Review Focus 1: turning the phone sideways keeps the selected note selected and its bar in view', async ({ page }, info) => {
  test.skip(projectOf(info) !== 'phone', 'the phone is the one that turns into another line format');
  await openSampleSheet(page);
  // The number of the second system's first bar tells the line format: the sample starts with a pickup bar, so
  // two bars a line put bar 2 there and four bars a line put bar 4 there.
  const secondSystemStartsAt = () => page.getByTestId('system').nth(1).locator('[data-bar-number]').textContent();
  expect(await secondSystemStartsAt()).toBe('2');

  // A note in the lower half of the sheet, scrolled to the middle of the screen: only a held view keeps it there.
  const note = page.locator('[data-hit]').nth(await page.locator('[data-hit]').count() - 6);
  await note.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await note.tap();
  await page.getByRole('dialog', { name: / · fingering$/ }).getByRole('button', { name: 'Done' }).tap();
  const selected = page.locator('[data-ev][data-selected="true"]');
  await expect(selected).toHaveCount(1);
  const id = await selected.getAttribute('data-ev');
  expect(await page.evaluate(() => scrollY), 'the sheet is scrolled down').toBeGreaterThan(400);
  const after = page.locator(`[data-ev="${id}"]`);
  const inView = () => after.evaluate(el => {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  });
  expect(await inView()).toBe(true);
  const barHeight = () => page.locator('[data-top-bar]').evaluate(el => el.getBoundingClientRect().height);

  // 844 x 390 keeps the phone layout (the shorter side is under 500) and changes the line format from 2 to 4 bars.
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(secondSystemStartsAt).toBe('4');
  await expect(after).toHaveAttribute('data-selected', 'true');
  // Still the phone's sheet page: its Key button, no Edit, no sidebar.
  await expect(page.getByRole('group', { name: 'Sheet tools' }).getByRole('button', { name: 'Key' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
  await expect(page.getByRole('complementary', { name: 'Sidebar' })).toHaveCount(0);
  await expect.poll(inView, 'the selected note stays in the viewport').toBe(true);
  // The system that held the top bar sits right under the sticky top bar, not behind it.
  const bar = await barHeight();
  const systemTops = await page.getByTestId('system').evaluateAll(els => els.map(el => el.getBoundingClientRect().top));
  expect(systemTops.some(top => Math.abs(top - bar) <= 4), `a system starts at ${bar}: ${systemTops.join(', ')}`).toBe(true);
  expect(await fitsWidth(page)).toBe(true);
});

test.describe('tablet landscape', () => {
  test.beforeEach(({}, info) => { test.skip(projectOf(info) !== 'tablet-landscape'); });

  const systemWidth = (page: import('@playwright/test').Page) => page.getByTestId('system').first().evaluate(el => el.getBoundingClientRect().width);

  test('with the inspector open the sheet lays out four bars a line', async ({ page }) => {
    await openSampleSheet(page);
    // The sample starts with a pickup bar: four bars a line put bar 4 at the start of the second system.
    await expect(page.getByTestId('system').nth(1).locator('[data-bar-number]')).toHaveText('4');
  });

  test('the sidebar opens over the sheet and leaves its width alone', async ({ page }) => {
    await openSampleSheet(page);
    const before = await systemWidth(page);
    await page.getByRole('button', { name: 'Sidebar' }).tap();
    await expect(page.getByRole('complementary', { name: 'Sidebar' })).toBeVisible();
    expect(await systemWidth(page)).toBe(before);
    await page.getByRole('button', { name: 'Close sidebar' }).click({ position: { x: 1000, y: 400 } });
    await expect(page.getByRole('complementary', { name: 'Sidebar' })).toBeHidden();
    expect(await systemWidth(page)).toBe(before);
  });

  test('with the inspector hidden the paper fills the width with five bars a line', async ({ page }) => {
    await openSampleSheet(page);
    await page.getByRole('button', { name: 'Inspector' }).tap();
    // The column's padding (24 px a side) is all that is left beside the paper.
    const width = page.viewportSize()!.width;
    await expect.poll(async () => (await page.getByTestId('paper').boundingBox())!.width).toBeGreaterThan(width - 2 * 24 - 2);
    // 1100 px of system hold five bars of at least 215 px; the pickup bar puts bar 5 at the start of the second system.
    await expect(page.getByTestId('system').nth(1).locator('[data-bar-number]')).toHaveText('5');
    expect(await fitsWidth(page)).toBe(true);
  });

  test("the inspector's sticky column stays inside the viewport", async ({ page }) => {
    await openSampleSheet(page);
    // The column is the inspector's parent: it scrolls inside itself, the inspector inside it is as tall as its content.
    const column = page.getByRole('complementary', { name: 'Inspector' }).locator('xpath=..');
    const box = (await column.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  });
});

test.describe('tablet portrait', () => {
  test.beforeEach(({}, info) => { test.skip(projectOf(info) !== 'tablet-portrait'); });

  const secondSystemStartsAt = (page: import('@playwright/test').Page) =>
    page.getByTestId('system').nth(1).locator('[data-bar-number]').textContent();

  test('the inspector stands at the right of the paper; hiding it gives the paper the width and four bars a line', async ({ page }) => {
    await openSampleSheet(page);
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    const paper = (await page.getByTestId('paper').boundingBox())!;
    const box = (await inspector.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(paper.x + paper.width - 1);
    expect(box.width).toBeCloseTo(300 - 1, -1);
    // The sample starts with a pickup bar: two bars a line put bar 2 at the start of the second system, four put bar 4 there.
    expect(await secondSystemStartsAt(page)).toBe('2');
    await page.getByRole('button', { name: 'Inspector' }).tap();
    await expect(inspector).toBeHidden();
    await expect.poll(() => secondSystemStartsAt(page)).toBe('4');
    expect(await fitsWidth(page)).toBe(true);
  });
});

test('tablet toolbar look: Done in the accent, Sheets tight to its icon, the tool buttons transparent', async ({ page }, info) => {
  test.skip(projectOf(info) !== 'tablet-landscape', 'the tablet toolbar');
  await openSampleSheet(page);
  const bar = page.getByRole('group', { name: 'Sheet tools' });
  const accent = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--c-accent)';
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  const style = (name: string, role: 'button' | 'link', prop: string) =>
    bar.getByRole(role, { name, exact: true }).evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);
  expect(await style('Sheets', 'link', 'padding-left')).toBe('4px');
  await expect.poll(() => style('Listen', 'button', 'background-color')).toBe('rgba(0, 0, 0, 0)');
  expect(await style('Play mode', 'button', 'background-color')).toBe('rgba(0, 0, 0, 0)');
  expect(await style('Edit', 'button', 'background-color')).toBe('rgba(0, 0, 0, 0)');
  await bar.getByRole('button', { name: 'Edit', exact: true }).tap();
  await expect.poll(() => style('Done', 'button', 'background-color')).toBe(accent);
});
