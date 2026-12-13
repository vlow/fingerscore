import { expect, test, type Page } from '@playwright/test';
import { fitsWidth, projectOf } from './touch-helpers';

// The Fingerings page on a phone and a tablet (design 6, 8): a quick lookup.

async function openFingerings(page: Page, query: string) {
  await page.goto('/');
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(`/fingerings?${query}`);
  await expect(page.getByRole('region', { name: /^Fingering for / })).toBeVisible();
}

/** The row of note chips that swipes. */
const noteRow = (page: Page) => page.getByRole('group', { name: 'Note', exact: true });
const fold = (page: Page) => page.locator('details').filter({ has: page.locator('summary', { hasText: 'Settings' }) });

test('Fingerings: nothing scrolls sideways, and the note cells are at least 44 px', async ({ page }) => {
  await openFingerings(page, 'inst=fl&note=C5');
  expect(await fitsWidth(page)).toBe(true);
  const small: string[] = [];
  for (const cell of await noteRow(page).getByRole('button').all()) {
    const box = (await cell.boundingBox())!;
    if (box.width < 44 || box.height < 44) small.push(`${await cell.textContent()}: ${box.width} x ${box.height}`);
  }
  expect(small).toEqual([]);
});

test('Fingerings: a far note in the URL is in the note row without a swipe', async ({ page }) => {
  await openFingerings(page, 'inst=fl&note=C7');
  const row = (await noteRow(page).boundingBox())!;
  const cell = noteRow(page).getByRole('button', { name: /^C7/ });
  await expect(cell).toHaveAttribute('aria-pressed', 'true');
  const box = (await cell.boundingBox())!;
  // In the row's visible box; on the phone it may sit at the row's edge.
  expect(box.x).toBeGreaterThanOrEqual(row.x - 1);
  expect(box.x + box.width).toBeLessThanOrEqual(row.x + row.width + 1);
});

test('Fingerings: a note cell picks the note', async ({ page }) => {
  await openFingerings(page, 'inst=fl&note=C5');
  const region = page.getByRole('region', { name: /^Fingering for / });
  const before = await region.getAttribute('aria-label');
  // The phone's row shows part of the range: take a note that is on it.
  const other = noteRow(page).locator('button[aria-pressed="false"]').nth(1);
  const name = await other.getAttribute('aria-label');
  await other.tap();
  await expect(noteRow(page).getByRole('button', { name: name! })).toHaveAttribute('aria-pressed', 'true');
  await expect(region).not.toHaveAttribute('aria-label', before!);
});

test('Fingerings on a tablet: a toolbar with the instrument menu; the note row swipes with a fade and a pill, no page buttons', async ({ page }, info) => {
  test.skip(projectOf(info) === 'phone', 'the phone has the frame\'s title and no toolbar');
  await openFingerings(page, 'inst=asax&note=Bb3');
  const toolbar = page.getByRole('group', { name: 'Fingerings tools' });
  const menu = toolbar.getByRole('combobox', { name: /instrument/ });
  expect((await menu.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // The frame adds no sidebar button of its own above the toolbar.
  await expect(page.getByRole('button', { name: /sidebar/i })).toHaveCount(1);
  await expect(page.getByRole('button', { name: /^Show (lower|higher) notes/ })).toHaveCount(0);
  const row = noteRow(page);
  const box = row.locator('..');
  await expect(box).toHaveAttribute('data-end', '');
  await expect(box).not.toHaveAttribute('data-start');
  const pill = box.locator(':scope > [aria-hidden="true"] > span');
  await expect(pill).toBeVisible();
  const start = (await pill.boundingBox())!.x;
  await row.evaluate(el => { el.scrollLeft = el.scrollWidth; });
  await expect(box).toHaveAttribute('data-start', '');
  await expect.poll(async () => (await pill.boundingBox())!.x).toBeGreaterThan(start + 100);
  await menu.selectOption('fl');
  await expect(toolbar).toContainText('Flute (C)');
});

test('Fingerings on a phone: the instrument menu under the title is 44 px tall and changes the instrument', async ({ page }, info) => {
  test.skip(projectOf(info) !== 'phone', 'the tablet has it in its toolbar');
  await openFingerings(page, 'inst=asax&note=C5');
  const menu = page.getByRole('combobox', { name: /instrument/ });
  expect((await menu.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await menu.selectOption('fl');
  await expect(page.locator('main')).toContainText('Flute (C)');
  await expect(page.getByRole('button', { name: /^Show (lower|higher) notes/ })).toHaveCount(0);
});

test('Fingerings: the folded settings open; a flute has none', async ({ page }) => {
  await openFingerings(page, 'inst=asax&note=Bb4');
  await expect(fold(page).locator('summary')).toContainText('You read');
  await fold(page).locator('summary').tap();
  await page.getByRole('radiogroup', { name: 'Name notes as', exact: true }).getByRole('radio', { name: 'It sounds', exact: true }).tap();
  await expect(fold(page).locator('summary')).toContainText('It sounds');
  await openFingerings(page, 'inst=fl&note=C5');
  await expect(fold(page)).toHaveCount(0);
});

test('Fingerings: the tablet in landscape shows both views, the phone and the portrait tablet one with a switch', async ({ page }, info) => {
  await openFingerings(page, 'inst=asax&note=Bb4');
  const both = projectOf(info) === 'tablet-landscape';
  await expect(page.getByRole('radiogroup', { name: 'Side of the instrument' })).toHaveCount(both ? 0 : 1);
});
