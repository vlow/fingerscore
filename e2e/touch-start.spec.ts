import { expect, test, type Locator, type Page } from '@playwright/test';
import { enterApp, fitsWidth, homeWithSheet, projectOf } from './touch-helpers';

// The start page on a phone and a tablet (spec 4–8): the landing page, the Sheets home, New sheet with Choose a part,
// and Show all.

/** A song with two parts, a melody and a bass. */
const TWO_PARTS = 'e2e/fixtures/two-parts.abc';
const HEADLINE = 'Learn to play any song with finger scores.';

/** "/" from an empty profile: the landing page. */
async function firstVisit(page: Page) {
  await page.goto('/');
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: HEADLINE })).toBeVisible();
}

/** "/" from an empty profile that has entered the app: the Sheets home with no sheet yet. */
async function emptyHome(page: Page) {
  await enterApp(page);
  await expect(page.getByRole('button', { name: 'Import a song' })).toBeVisible();
}

const newSheet = (page: Page) => page.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ });
const system = (page: Page) => page.getByTestId('system').first();

/** The two-part song read from Files in the New sheet: Choose a part. */
async function choosePart(page: Page) {
  await emptyHome(page);
  await page.getByRole('button', { name: 'Import a song' }).click();
  await newSheet(page).getByLabel('Choose from Files').setInputFiles(TWO_PARTS);
  await expect(newSheet(page).getByRole('heading', { name: 'Choose a part' })).toBeVisible();
}

/** The controls a finger taps that are smaller than 44 × 44 px; links inside a sentence are not targets of their own. */
function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => Array.from(document.querySelectorAll('button, a[href], label:has(input[type=file]), input:not([type=file]), select')).flatMap(el => {
    if (el.closest('[inert], [aria-hidden="true"], p')) return [];
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === 'hidden') return [];
    // A radio or checkbox sits in a label that is its target.
    const target = el.matches('input[type=radio], input[type=checkbox]') ? el.closest('label')?.getBoundingClientRect() ?? r : r;
    if (target.width >= 44 && target.height >= 44) return [];
    return [`${(el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40)} ${Math.round(target.width)} × ${Math.round(target.height)}`];
  }));
}

/** Each state of the start page, reached from an empty profile. */
const STATES: { id: string; open(page: Page): Promise<void> }[] = [
  { id: 'landing', open: firstVisit },
  { id: 'home, no sheet', open: emptyHome },
  { id: 'home with a sheet', open: homeWithSheet },
  {
    id: 'New sheet',
    open: async page => {
      await homeWithSheet(page);
      await page.getByRole('button', { name: '+ New sheet' }).click();
      await expect(newSheet(page)).toBeVisible();
    },
  },
  { id: 'Choose a part', open: choosePart },
  {
    id: 'Show all, Edit',
    open: async page => {
      await homeWithSheet(page);
      await page.getByRole('link', { name: 'Show all' }).click();
      await page.getByRole('button', { name: 'Edit' }).click();
      await expect(page.getByRole('button', { name: 'Delete Auld Lang Syne' })).toBeVisible();
    },
  },
];

for (const state of STATES) {
  test(`${state.id}: nothing scrolls sideways, and the targets are at least 44 px`, async ({ page }) => {
    await state.open(page);
    expect(await fitsWidth(page)).toBe(true);
    expect(await smallTargets(page)).toEqual([]);
  });
}

test('a first visit shows the landing page; its previews take no focus and a tap on one does nothing', async ({ page }) => {
  await firstVisit(page);
  const previews = page.locator('[data-preview]');
  // Three steps; the tablet adds the Play mode sheet beside the headline.
  await expect(previews).toHaveCount(projectOf(test.info()) === 'phone' ? 3 : 4);
  for (const preview of await previews.all()) {
    await expect(preview).toHaveAttribute('aria-hidden', 'true');
    expect(await preview.evaluate(e => getComputedStyle(e).pointerEvents)).toBe('none');
  }

  // Tab through the whole page: the focus visits the page's controls and never lands in a picture.
  const visited: string[] = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const stop = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      return { inPreview: !!el.closest('[data-preview]'), name: (el.getAttribute('aria-label') || el.textContent || '').trim() };
    });
    if (!stop) continue;
    expect(stop.inPreview, `${stop.name} is inside a preview`).toBe(false);
    visited.push(stop.name);
  }
  expect(visited).toContain('Open fingerscore');

  // A tap on a picture does nothing: the landing page stays, nothing takes the focus.
  await page.locator('body').evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const last = previews.last();
  await last.scrollIntoViewIfNeeded();
  const box = (await last.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  expect(new URL(page.url()).pathname).toBe('/');
  await expect(page.getByRole('heading', { level: 1, name: HEADLINE })).toBeVisible();
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
});

test('Open fingerscore leads to the home, and a reload stays there', async ({ page }) => {
  await firstVisit(page);
  await page.getByRole('button', { name: 'Open fingerscore' }).first().click();
  await expect(page.getByRole('button', { name: 'Import a song' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Sheets' })).toBeAttached();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Import a song' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: HEADLINE })).toHaveCount(0);
});

test('Open fingerscore at the bottom of the landing page shows the home from its top, focus on its heading', async ({ page }) => {
  await firstVisit(page);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  // The phone's button is fixed at the bottom of the screen, the tablet's in the sticky top bar: both stay in view.
  await page.getByRole('button', { name: 'Open fingerscore' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Sheets' })).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('New sheet: Sample songs, Auld Lang Syne opens the sheet', async ({ page }) => {
  await emptyHome(page);
  await page.getByRole('button', { name: 'Import a song' }).click();
  await newSheet(page).getByRole('group', { name: 'Sample songs' }).getByRole('button', { name: /^Auld Lang Syne/ }).click();
  await expect(system(page)).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/sheet');
});

test('New sheet: a song with two parts from Files shows Choose a part with a piano roll for each; Make the sheet opens it', async ({ page }) => {
  await choosePart(page);
  const dialog = newSheet(page);
  await expect(dialog.getByRole('radio')).toHaveCount(2);
  await expect(dialog.getByRole('img', { name: /^Piano roll of / })).toHaveCount(2);
  await dialog.getByRole('button', { name: /^Make the sheet from / }).click();
  await expect(system(page)).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/sheet');
});

test('Try a sample opens the New sheet with the sample\'s 4 parts in Choose a part; Make the sheet opens it', async ({ page }, info) => {
  test.skip(projectOf(info) === 'tablet-portrait', 'the phone and one tablet');
  await emptyHome(page);
  await page.getByRole('button', { name: 'Try a sample' }).click();
  const dialog = newSheet(page);
  await expect(dialog.getByRole('heading', { name: 'Choose a part' })).toBeVisible();
  await expect(dialog.getByRole('img', { name: /^Piano roll of / })).toHaveCount(4);
  expect(new URL(page.url()).pathname).toBe('/');
  await dialog.getByRole('button', { name: 'Make the sheet from Melody' }).click();
  await expect(system(page)).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/sheet');
});

test('with a saved sheet the home lists it, and its Play mode button opens Play mode', async ({ page }) => {
  await homeWithSheet(page);
  const sheets = page.getByRole('region', { name: 'Your sheets' });
  await expect(sheets.getByRole('listitem')).toHaveCount(1);
  await expect(sheets.getByRole('listitem')).toContainText('Auld Lang Syne');
  await sheets.getByRole('link', { name: 'Play mode: Auld Lang Syne' }).click();
  await expect(page.getByRole('region', { name: 'Play mode' })).toBeVisible();
});

test('Show all: Edit, Delete asks, the sheet goes, Undo brings it back', async ({ page }) => {
  await homeWithSheet(page);
  await page.goto('/?view=all');
  await expect(page.getByRole('heading', { level: 1, name: 'Your sheets' })).toBeVisible();
  const sheet = page.getByRole('link', { name: /Auld Lang Syne/ }).first();
  await expect(sheet).toBeVisible();
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('button', { name: 'Delete Auld Lang Syne' }).click();
  await page.getByRole('group', { name: 'Delete Auld Lang Syne?' }).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No sheets saved in this browser yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(sheet).toBeVisible();
  await expect(page.getByText('No sheets saved in this browser yet.')).toHaveCount(0);
});

/** The New sheet popover's place against its button: right below it, right edges aligned. */
async function hangsFrom(popover: Locator, button: Locator) {
  const p = (await popover.boundingBox())!;
  const b = (await button.boundingBox())!;
  expect(Math.abs(p.y - (b.y + b.height + 8))).toBeLessThan(2);
  expect(Math.abs(p.x + p.width - (b.x + b.width))).toBeLessThan(2);
}

test('turning the iPad with New sheet open keeps the popover under its button, and Done leaves no layer behind', async ({ page }, info) => {
  test.skip(projectOf(info) === 'phone', 'the phone keeps its layout sideways');
  await emptyHome(page);
  const button = page.getByRole('button', { name: '+ New sheet' });
  await button.click();
  await hangsFrom(newSheet(page), button);
  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({ width: height, height: width });
  await expect(newSheet(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close New sheet' })).toHaveCount(1);
  await expect(() => hangsFrom(newSheet(page), button)).toPass();
  expect(await fitsWidth(page)).toBe(true);
  await newSheet(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(newSheet(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Close New sheet' })).toHaveCount(0);
});
