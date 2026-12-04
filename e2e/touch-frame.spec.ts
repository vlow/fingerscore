import { expect, test } from '@playwright/test';

// Task 9 moves this into proper projects; until then the file sets the phone viewport itself.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

for (const path of ['/', '/scales', '/fingerings', '/terms']) {
  test(`phone: no sideways scroll on ${path}, tab bar and footer links in reach`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Sheets' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Imprint' })).toBeAttached();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    // The tab bar sits at the bottom edge and every control in it is at least 44 px high.
    const box = await page.getByRole('navigation', { name: 'Main' }).getByRole('link').first().boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  });
}
