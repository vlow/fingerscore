import { expect, test, type Page } from '@playwright/test';
import { fitsWidth, projectOf } from './touch-helpers';

// The Scales page on a phone and a tablet (design 4, 8). A scale's Play mode filling the width is in touch-play.spec.ts
// ("Play mode on Scales: the paper fills the width and the notes per line follow the zoom").

/** Scales from an empty profile, with `settings` stored as the last choice. */
async function openScales(page: Page, settings: Record<string, unknown> = {}) {
  await page.goto('/');
  await page.evaluate(s => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('fingerscore.scales', JSON.stringify(s)); }, settings);
  await page.goto('/scales');
  await expect(page.getByRole('heading', { name: 'Scales with fingerings' })).toBeAttached();
  await expect(page.locator('[data-preview] [data-note]').first()).toBeVisible();
}

const caption = (page: Page) => page.locator('[data-preview] h2');
/** The page's own More (Save as PDF, Print), not the phone tab bar's. */
const pageMore = (page: Page) => page.getByRole('main').getByRole('button', { name: 'More' });
const chips = (page: Page, group: string) => page.getByRole('group', { name: group, exact: true }).getByRole('button');

test('Scales: nothing scrolls sideways, and the chips and the Play mode button are at least 44 px', async ({ page }) => {
  await openScales(page, { range: 'all', direction: 'updown' });
  expect(await fitsWidth(page)).toBe(true);
  const small: string[] = [];
  const controls = [...await chips(page, 'Scale').all(), ...await chips(page, 'Key').all(), page.getByRole('button', { name: 'Play mode' }), pageMore(page)];
  for (const control of controls) {
    const box = (await control.boundingBox())!;
    if (box.width < 44 || box.height < 44) small.push(`${await control.textContent()}: ${box.width} x ${box.height}`);
  }
  expect(small).toEqual([]);
});

test('Scales: a key chip changes the caption, a scale chip the scale', async ({ page }) => {
  await openScales(page);
  const before = await caption(page).textContent();
  await chips(page, 'Key').nth(3).tap();
  await expect(chips(page, 'Key').nth(3)).toHaveAttribute('aria-pressed', 'true');
  await expect(caption(page)).not.toHaveText(before!);
  const major = await caption(page).textContent();
  await chips(page, 'Scale').nth(1).tap();
  await expect(chips(page, 'Scale').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(caption(page)).not.toHaveText(major!);
});

test('Scales: the folded settings open and change the scale; a transposing instrument says "sounds in"', async ({ page }) => {
  await openScales(page, { inst: 'asax' });
  const fold = page.locator('details').filter({ has: page.locator('summary', { hasText: 'Settings' }) });
  await expect(fold.locator('summary')).toContainText('1 octave · up');
  const notes = page.locator('[data-preview] [data-note]');
  const one = await notes.count();
  await fold.locator('summary').tap();
  await page.getByRole('radiogroup', { name: 'Range', exact: true }).getByRole('radio', { name: '2 octaves', exact: true }).tap();
  await expect(fold.locator('summary')).toContainText('2 octaves · up');
  expect(await notes.count()).toBeGreaterThan(one);
  // Naming the keys by their sound: the folded line says so and the chips keep their second line.
  await page.getByRole('radiogroup', { name: 'Name keys by', exact: true }).getByRole('radio', { name: 'Sounds in', exact: true }).tap();
  await expect(fold.locator('summary')).toContainText('sounds in');
  await expect(caption(page)).toContainText('sounds');
  await expect(chips(page, 'Key').first()).toContainText('you read');
});

test('Scales: Play mode opens from the button; a preview tap opens the fingering', async ({ page }, info) => {
  await openScales(page);
  await page.locator('[data-preview] [data-note-hit]').first().tap();
  if (projectOf(info) === 'phone') {
    await expect(page.getByRole('dialog', { name: / · fingering$/ })).toBeVisible();
    await page.keyboard.press('Escape');
  } else {
    // The tablet's inspector: the Fingering card names the note and holds its fingering.
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    await expect(inspector.locator('summary', { hasText: 'Fingering' })).toContainText(/[A-G][♭♯]?\d/);
    await expect(inspector.locator('[data-fingering-panel]')).toBeVisible();
  }
  await page.getByRole('button', { name: 'Play mode' }).tap();
  await expect(page.getByTestId('play-zoom')).toBeVisible();
});

test('Scales: a tap on a note\'s head selects it with the sheet\'s mark and shows its fingering; a second tap unselects it', async ({ page }, info) => {
  await openScales(page);
  const head = page.locator('[data-preview] [data-note]').nth(2).locator('[data-head]');
  const tapHead = async () => {
    await head.evaluate(el => el.scrollIntoView({ block: 'center' }));
    const box = (await head.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  const mark = page.locator('[data-preview] [data-mark="selected"]');
  await expect(mark).toHaveCount(0);
  await tapHead();
  await expect(mark).toBeVisible();
  await expect(page.locator('[data-preview] [data-note]').nth(2)).toHaveAttribute('data-selected', 'true');
  if (projectOf(info) === 'phone') {
    await expect(page.getByRole('dialog', { name: / · fingering$/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  } else {
    await expect(page.getByRole('complementary', { name: 'Inspector' }).locator('[data-fingering-panel]')).toBeVisible();
  }
  await tapHead();
  await expect(mark).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('Scales: a tap on a note\'s chart selects it too, and a second tap there unselects it', async ({ page }, info) => {
  await openScales(page);
  const column = page.locator('[data-preview] [data-note-hit]').nth(3);
  // The chart is the lower part of the note's column: tap well below the staff.
  // Tapped by position inside the column, which Playwright scrolls to and waits on until it stands still.
  const tapChart = async () => {
    const box = (await column.boundingBox())!;
    await column.tap({ position: { x: box.width / 2, y: box.height * 0.8 } });
  };
  const mark = page.locator('[data-preview] [data-mark="selected"]');
  await tapChart();
  await expect(mark).toBeVisible();
  if (projectOf(info) === 'phone') {
    // The Note sheet arrives a moment after the tap: close it once it is there.
    await expect(page.getByRole('dialog', { name: / · fingering$/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await tapChart();
  await expect(mark).toHaveCount(0);
});

test('Scales: print shows the desktop-width scale and not the preview', async ({ page }) => {
  await openScales(page, { range: 'all', direction: 'updown' });
  await page.emulateMedia({ media: 'print' });
  const line = page.locator('[data-print-scale] [data-line-box]').first();
  await expect(line).toBeVisible();
  // Layout width: the print stylesheet may shrink the box to the page with a transform.
  expect(await line.evaluate(el => (el as HTMLElement).offsetWidth)).toBe(860);
  await expect(page.locator('[data-preview]')).toBeHidden();
});

test('Scales on a tablet: a toolbar, and the inspector beside the preview that the Inspector button hides', async ({ page }, info) => {
  test.skip(projectOf(info) === 'phone', 'the phone has no toolbar or inspector');
  await openScales(page);
  const toolbar = page.getByRole('group', { name: 'Scales tools' });
  for (const name of ['Sidebar', 'Play mode', 'More', 'Inspector']) await expect(toolbar.getByRole('button', { name, exact: true })).toBeVisible();
  // The frame adds no sidebar button of its own above the toolbar.
  await expect(page.getByRole('button', { name: /sidebar/i })).toHaveCount(1);
  const inspector = page.getByRole('complementary', { name: 'Inspector' });
  await expect(inspector).toContainText('No note selected');
  // The preview ends left of the inspector.
  const preview = (await page.locator('[data-preview]').boundingBox())!;
  const side = (await inspector.boundingBox())!;
  expect(preview.x + preview.width).toBeLessThanOrEqual(side.x);
  await toolbar.getByRole('button', { name: 'Inspector' }).tap();
  await expect(inspector).toBeHidden();
  // Without the inspector the preview takes the width.
  await expect.poll(async () => (await page.locator('[data-preview]').boundingBox())!.width).toBeGreaterThan(preview.width);
  await page.locator('[data-preview] [data-note-hit]').nth(2).tap();
  await expect(inspector.locator('[data-fingering-panel]')).toBeVisible();
});

test('Scales on a tablet: the keys swipe in one line, faded at the side with more, a pill under them following the scroll', async ({ page }, info) => {
  test.skip(projectOf(info) === 'phone', 'the phone has its own swipe test');
  await openScales(page);
  const row = page.getByRole('group', { name: 'Key', exact: true });
  const first = (await chips(page, 'Key').first().boundingBox())!;
  const last = (await chips(page, 'Key').last().boundingBox())!;
  expect(last.y).toBe(first.y);
  const box = row.locator('..');
  await expect(box).toHaveAttribute('data-end', '');
  await expect(box).not.toHaveAttribute('data-start');
  const pill = box.locator(':scope > [aria-hidden="true"] > span');
  await expect(pill).toBeVisible();
  const start = (await pill.boundingBox())!.x;
  await row.evaluate(el => { el.scrollLeft = el.scrollWidth; });
  await expect(box).toHaveAttribute('data-start', '');
  await expect(box).not.toHaveAttribute('data-end');
  await expect.poll(async () => (await pill.boundingBox())!.x).toBeGreaterThan(start + 100);
});

test('Scales on a tablet: the instrument menu under the title is 44 px tall and changes the instrument', async ({ page }, info) => {
  test.skip(projectOf(info) === 'phone', 'the phone shows the instrument field');
  await openScales(page);
  const toolbar = page.getByRole('group', { name: 'Scales tools' });
  const menu = toolbar.getByRole('combobox', { name: 'Instrument' });
  expect((await menu.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(toolbar).toContainText('Alto sax (E♭)');
  await menu.selectOption('fl');
  await expect(toolbar).toContainText('Flute (C)');
  await expect(chips(page, 'Key').first()).toHaveAccessibleName('C');
});

test('Scales on a phone: the instrument menu under the title is 44 px tall and changes the instrument', async ({ page }, info) => {
  test.skip(projectOf(info) !== 'phone', 'the tablet has it in its toolbar');
  await openScales(page);
  const menu = page.getByRole('combobox', { name: 'Instrument' });
  expect((await menu.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await menu.selectOption('fl');
  await expect(page.locator('main')).toContainText('Flute (C)');
  await expect(chips(page, 'Key').first()).toHaveAccessibleName('C');
});

test('Scales: More holds Save as PDF and Print', async ({ page }) => {
  await openScales(page);
  await pageMore(page).tap();
  const menu = page.getByRole('dialog', { name: 'More' });
  await expect(menu.getByRole('button', { name: 'Save as PDF' })).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Print' })).toBeVisible();
});
