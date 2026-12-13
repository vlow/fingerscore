import { expect, type Page, type TestInfo } from '@playwright/test';

export type TouchProject = 'phone' | 'tablet-landscape' | 'tablet-portrait';

/** The project a touch spec runs in. */
export const projectOf = (info: TestInfo) => info.project.name as TouchProject;

/** The sample sheet, opened from an empty profile. */
export async function openSampleSheet(page: Page) {
  await page.goto('/');
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto('/');
  await page.getByRole('button', { name: 'or try a sample song' }).click();
  await page.getByRole('button', { name: /Make the sheet from/ }).click();
  await expect(page.getByTestId('system').first()).toBeVisible();
  // The touch layouts draw a long sheet a few systems at a time: wait for the whole sheet.
  await expect(page.locator('[data-testid="paper"][data-complete]')).toHaveCount(1);
}

/** True when nothing on the page scrolls sideways. */
export const fitsWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
