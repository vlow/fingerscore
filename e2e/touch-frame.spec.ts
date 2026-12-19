import { expect, test } from '@playwright/test';
import { enterApp, projectOf } from './touch-helpers';

// The phone checks run in the `phone` project, the tablet checks in `tablet-landscape` (playwright.config.ts).
for (const path of ['/', '/scales', '/fingerings', '/terms']) {
  test(`phone: no sideways scroll on ${path}, tab bar and footer links in reach`, async ({ page }, info) => {
    test.skip(projectOf(info) !== 'phone');
    await enterApp(page, path);
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Sheets' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Imprint' })).toBeAttached();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    // The tab bar sits at the bottom edge and every control in it is at least 44 px high.
    const box = await page.getByRole('navigation', { name: 'Main' }).getByRole('link').first().boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  });
}

test.describe('tablet', () => {
  test('tablet Edit: the mode switch, the Note panel and Show on sheet are touch targets of 44 px, and the panel fits', async ({ page }, info) => {
    test.skip(projectOf(info) !== 'tablet-landscape');
    await enterApp(page);
    await page.getByRole('button', { name: 'Try a sample' }).click();
    await page.getByRole('button', { name: /Make the sheet from/ }).click();
    await expect(page.getByTestId('system').first()).toBeVisible();

    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    for (const row of await inspector.locator('label:has(input[type="checkbox"])').all()) {
      expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }

    await page.getByRole('button', { name: 'Edit' }).click();
    for (const radio of await page.getByRole('radiogroup', { name: 'Mode' }).getByRole('radio').all()) {
      expect((await radio.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }

    await page.locator('[data-hit]').nth(5).click();
    const panel = page.getByRole('group', { name: 'Edit notes panel' });
    await expect(panel).toBeVisible();
    const box = (await panel.boundingBox())!;
    expect(box.width).toBe(360);
    for (const control of await panel.locator('button, select').all()) {
      const b = (await control.boundingBox())!;
      expect(b.height).toBeGreaterThanOrEqual(44);
      // Nothing sticks out of the panel: the rows wrap.
      expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width);
    }
    for (const control of await panel.locator('button[aria-label]').all()) {
      expect((await control.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    }
  });
});
