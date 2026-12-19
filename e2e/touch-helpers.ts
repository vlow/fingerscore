import { expect, type Page, type TestInfo } from '@playwright/test';

export type TouchProject = 'phone' | 'tablet-landscape' | 'tablet-portrait';

/** The project a touch spec runs in. */
export const projectOf = (info: TestInfo) => info.project.name as TouchProject;

/**
 * `path` from an empty profile that has entered the app: at "/" the Sheets home with no sheet yet, not the landing page a
 * first visit shows.
 */
export async function enterApp(page: Page, path = '/') {
  await page.goto('/');
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('fingerscore.entered', '1'); });
  await page.goto(path);
}

/** Saves the open sheet: the phone keeps Save in the More sheet, the tablet in the Share and more popover. */
export async function saveOnTouch(page: Page) {
  await page.getByRole('button', { name: /^(More|Share and more)$/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Save(?! as)/ }).click();
  await expect(page.getByRole('dialog').getByText('Saved', { exact: true })).toBeVisible();
}

/** The Sheets home with one saved sheet: Auld Lang Syne, opened from the home's tunes and saved once. */
export async function homeWithSheet(page: Page) {
  await enterApp(page);
  await page.getByRole('button', { name: /^Auld Lang Syne/ }).click();
  await expect(page.getByTestId('system').first()).toBeVisible();
  await saveOnTouch(page);
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Your sheets' })).toBeVisible();
}

/** The sample sheet, opened from an empty profile: the home's Try a sample, then Choose a part in the New sheet. */
export async function openSampleSheet(page: Page) {
  await enterApp(page);
  await page.getByRole('button', { name: 'Try a sample' }).click();
  await page.getByRole('button', { name: /Make the sheet from/ }).click();
  await expect(page.getByTestId('system').first()).toBeVisible();
  // The touch layouts draw a long sheet a few systems at a time: wait for the whole sheet.
  await expect(page.locator('[data-testid="paper"][data-complete]')).toHaveCount(1);
}

/** True when nothing on the page scrolls sideways. */
export const fitsWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
