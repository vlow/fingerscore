import { expect, type Locator, type Page } from '@playwright/test';
import { enterApp, homeWithSheet, saveOnTouch } from './touch-helpers';

/** One named state of the app, reached from an empty browser profile. */
export interface AppState {
  id: string;
  /** Something that is visible once the state is reached. */
  landmark: (page: Page) => Locator;
  /** Starts from cleared storage, reaches the state, waits for `landmark` and for the fonts. */
  open: (page: Page) => Promise<void>;
  /** Not on the phone, which has no Edit, page bar, ⇅ pills or docked panels. The desktop and the tablets run it. */
  desktop?: true;
}

/** Starts from an empty browser profile for the app's origin, then opens `path`. */
async function clean(page: Page, path = '/') {
  await page.goto('/');
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(path);
}

const SAMPLE = /^(or try a sample song|Try a sample)$/;
const MAKE = /Make the sheet from/;
const status = (page: Page, text: string) => page.getByRole('status').filter({ hasText: new RegExp(`^${text}$`) });
const saveButton = (page: Page) => page.getByRole('button', { name: 'Save', exact: true });
const gallery = (page: Page) => page.getByRole('region', { name: 'Your sheets' });
const system = (page: Page) => page.getByTestId('system').first();
async function mode(page: Page, name: 'View' | 'Edit notes' | 'Lyrics' | 'Chords') {
  // On a tablet the mode switch shows after the Edit button (design 6.4); the desktop shows it always.
  const edit = page.getByRole('button', { name: 'Edit', exact: true });
  if (await edit.count() > 0) await edit.click();
  await page.getByRole('radiogroup', { name: 'Mode' }).getByRole('radio', { name }).click();
}
const heading = (name: string | RegExp) => (page: Page) => page.getByRole('heading', { level: 1, name });
const scalesPage = (page: Page) => page.getByRole('heading', { name: 'Scales with fingerings' });

/** The sample, from the desktop's start page (its Tracks page) or the touch home's "Try a sample" (Choose a part in the New sheet). */
async function sample(page: Page) {
  await enterApp(page);
  await page.getByRole('button', { name: SAMPLE }).click();
}

/** Sample, track, sheet. */
async function sheet(page: Page) {
  await sample(page);
  await page.getByRole('button', { name: MAKE }).click();
  await expect(system(page)).toBeVisible();
}

/** The sheet, saved once, back on the start page. */
async function startWithSavedSheet(page: Page) {
  await sheet(page);
  if (await page.getByRole('button', { name: /^(More|Share and more)$/ }).count() > 0) {
    await saveOnTouch(page);
  } else {
    await saveButton(page).click();
    await expect(status(page, 'Saved')).toBeVisible();
  }
  await page.goto('/');
}

async function altPopover(page: Page) {
  const pill = page.getByRole('button', { name: /^⇅ \d+ alternate fingerings for / }).first();
  await pill.evaluate(e => e.scrollIntoView({ block: 'center' }));
  await pill.click();
}

const RAW: AppState[] = [
  {
    id: 'start-empty',
    landmark: page => page.getByTestId('drop-zone'),
    open: async page => {
      await clean(page);
      const site = page.locator('nav[aria-label="Site"]').first();
      // Visible everywhere but on a touch tablet, whose sidebar (with the footer links) is closed until the button opens it: attached there.
      if (await page.evaluate(() => matchMedia('(pointer: coarse)').matches) && (page.viewportSize()?.width ?? 0) >= 768) await expect(site).toBeAttached();
      else await expect(site).toBeVisible();
    },
  },
  {
    id: 'start-strip',
    landmark: page => gallery(page).getByRole('button', { name: 'All 1' }),
    open: startWithSavedSheet,
  },
  {
    id: 'start-library',
    landmark: page => gallery(page).getByText(/saved in this browser/),
    open: async page => {
      await startWithSavedSheet(page);
      await gallery(page).getByRole('button', { name: 'All 1' }).click();
    },
  },
  {
    id: 'start-refusal',
    landmark: page => page.getByRole('alert').filter({ hasText: 'is not a format fingerscore reads' }),
    open: async page => {
      await clean(page);
      await page.getByTestId('drop-zone').locator('input[type=file]').setInputFiles({
        name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not music'),
      });
    },
  },
  {
    id: 'tracks',
    landmark: page => page.getByRole('button', { name: MAKE }),
    open: sample,
  },
  {
    id: 'sheet-view',
    landmark: system,
    open: sheet,
  },
  {
    id: 'sheet-edit-selected',
    desktop: true,
    landmark: page => page.locator('[aria-live=polite]').filter({ hasText: /^Selected: / }),
    open: async page => {
      await sheet(page);
      await mode(page, 'Edit notes');
      await page.locator('[data-hit]').nth(1).click();
    },
  },
  {
    // The Bar section of the panel and the amber notice: a D.S. without a Segno.
    id: 'sheet-jump-notice',
    desktop: true,
    landmark: page => page.getByRole('status', { name: 'Jump marks' }).filter({ hasText: 'needs a Segno' }),
    open: async page => {
      await sheet(page);
      await mode(page, 'Edit notes');
      await page.locator('[data-hit]').nth(1).click();
      await page.getByRole('group', { name: 'Edit notes panel' }).getByLabel('Jump at the end of the bar').selectOption({ label: 'D.S.' });
    },
  },
  {
    id: 'sheet-lyrics',
    desktop: true,
    landmark: page => page.getByRole('group', { name: 'Lyrics panel' }).getByLabel('Lyric'),
    open: async page => {
      await sheet(page);
      await mode(page, 'Lyrics');
      await page.locator('[data-hit]').first().click();
    },
  },
  {
    id: 'sheet-chords',
    desktop: true,
    landmark: page => page.getByRole('group', { name: 'Chords panel' }).getByLabel('Chord'),
    open: async page => {
      await sheet(page);
      await mode(page, 'Chords');
      await page.locator('[data-hit]').first().click();
    },
  },
  {
    id: 'sheet-out-of-range',
    desktop: true,
    landmark: page => page.getByRole('alert').filter({ hasText: 'out of range' }),
    open: async page => {
      await sheet(page);
      // The tablet's inspector folds the key to one line: open it.
      const keyLine = page.getByRole('complementary', { name: 'Inspector' }).locator('summary', { hasText: /^Key(?!s)/ });
      if (await keyLine.count() > 0) await keyLine.click();
      for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Octave up' }).click();
      // The banner stands above the paper: show it, not what the click scrolled under the toolbar.
      await page.evaluate(() => scrollTo(0, 0));
    },
  },
  {
    id: 'sheet-alt-popover',
    desktop: true,
    landmark: page => page.getByRole('dialog'),
    open: async page => {
      await sheet(page);
      await altPopover(page);
    },
  },
  {
    id: 'sheet-file-menu',
    desktop: true,
    landmark: page => page.getByRole('menu', { name: 'File' }),
    open: async page => {
      await sheet(page);
      await page.getByRole('button', { name: /^File/ }).click();
    },
  },
  {
    id: 'sheet-pdf-message',
    desktop: true,
    landmark: page => page.getByRole('alert').filter({ hasText: "The PDF can't show these characters" }),
    open: async page => {
      await sheet(page);
      await mode(page, 'Lyrics');
      await page.locator('[data-hit]').first().click();
      await page.getByRole('group', { name: 'Lyrics panel' }).getByLabel('Lyric').fill('Привіт');
      await page.getByRole('button', { name: /^File/ }).click();
      await page.getByRole('menuitem', { name: 'Download PDF' }).click();
    },
  },
  {
    // The keyboard shortcuts panel, docked beside the sheet, with Edit notes as the current group.
    id: 'sheet-keys-panel',
    desktop: true,
    landmark: page => page.getByRole('complementary', { name: 'Keyboard shortcuts' }),
    open: async page => {
      await sheet(page);
      await mode(page, 'Edit notes');
      await page.getByRole('group', { name: /^Sheet music/ }).focus();
      await page.keyboard.press('?');
    },
  },
  {
    id: 'play-mode',
    landmark: page => page.getByRole('region', { name: 'Play mode' }),
    open: async page => {
      await sheet(page);
      await page.getByRole('button', { name: 'Play mode' }).click();
      // Touch Play mode opens with the card that says what a tap does: close it, as a player does before playing.
      await expect(page.getByRole('region', { name: 'Play mode' })).toBeVisible();
      const card = page.getByRole('dialog', { name: 'How to use Play mode' });
      if (await card.count() > 0) await card.getByRole('button', { name: 'Close' }).click();
    },
  },
  {
    id: 'play-mode-keys',
    landmark: page => page.getByRole('dialog', { name: 'Play mode keys' }),
    open: async page => {
      await sheet(page);
      await page.getByRole('button', { name: 'Play mode' }).click();
      await page.getByRole('button', { name: '? Keyboard shortcuts' }).click();
    },
  },
  {
    id: 'scales',
    landmark: page => page.locator('[data-note]').first(),
    open: async page => {
      await clean(page, '/scales');
      await expect(scalesPage(page)).toBeVisible();
    },
  },
  {
    id: 'scales-alt-popover',
    landmark: page => page.getByRole('dialog'),
    open: async page => {
      await clean(page, '/scales');
      await page.getByRole('radiogroup', { name: 'Key', exact: true }).getByRole('radio', { name: 'F · sounds A♭', exact: true }).click();
      await altPopover(page);
    },
  },
  {
    id: 'sheet-fingering-panel',
    desktop: true,
    landmark: page => page.getByRole('complementary', { name: 'Fingering' }),
    open: async page => {
      await sheet(page);
      await page.locator('[data-chart-hit]').nth(1).click();
    },
  },
  {
    id: 'scales-fingering-panel',
    // Docked beside the scale on the desktop, in the inspector on the tablets, in the Note sheet on the phone.
    landmark: page => page.getByRole('complementary', { name: 'Fingering' })
      .or(page.getByRole('complementary', { name: 'Inspector' }).locator('[data-fingering-panel]'))
      .or(page.getByRole('dialog', { name: / · fingering$/ })),
    open: async page => {
      await clean(page, '/scales');
      await expect(scalesPage(page)).toBeVisible();
      const button = page.getByRole('button', { name: 'Fingering', exact: true });
      // The phone and the tablets have no Fingering button: a tap in a note's column opens its fingering (design 4.4).
      if (await button.count() > 0) await button.click();
      else await page.locator('[data-note-hit]').first().click();
    },
  },
  {
    id: 'fingerings',
    landmark: page => page.getByRole('region', { name: /^Fingering for / }),
    open: page => clean(page, '/fingerings?inst=asax&note=Bb4'),
  },
  { id: 'about', landmark: heading('Why I made fingerscore'), open: page => clean(page, '/about') },
  { id: 'imprint', landmark: heading('Imprint'), open: page => clean(page, '/imprint') },
  { id: 'privacy', landmark: heading('Privacy'), open: page => clean(page, '/privacy') },
  { id: 'terms', landmark: heading('Terms of Use'), open: page => clean(page, '/terms') },
];

/** Each state's `open` also waits for its landmark and for the fonts. */
const tools = (page: Page) => page.getByRole('group', { name: 'Sheet tools' });

/** The phone's sheet page (under 768 px): its Key, Note and More sheets, and the banner after a key change there. */
const PHONE_RAW: AppState[] = [
  {
    id: 'phone-key-sheet',
    landmark: page => page.getByRole('dialog', { name: 'Key' }),
    open: async page => {
      await sheet(page);
      await tools(page).getByRole('button', { name: 'Key' }).click();
    },
  },
  {
    id: 'phone-out-of-range',
    landmark: page => page.getByRole('alert').filter({ hasText: 'out of range' }),
    open: async page => {
      await sheet(page);
      await tools(page).getByRole('button', { name: 'Key' }).click();
      for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Octave up' }).click();
      await page.getByRole('button', { name: 'Done' }).click();
      // The banner stands above the paper: show it, not the paper it scrolled under the top bar.
      await page.evaluate(() => scrollTo(0, 0));
    },
  },
  {
    id: 'phone-note-sheet',
    landmark: page => page.getByRole('dialog', { name: / · fingering$/ }),
    open: async page => {
      await sheet(page);
      await page.locator('[data-hit]').nth(1).click();
    },
  },
  {
    // The amber notice of the jump marks (a D.S. without a Segno) above the paper, on a sheet imported with it: the phone cannot edit.
    id: 'phone-jump-notice',
    landmark: page => page.getByRole('status', { name: 'Jump marks' }).filter({ hasText: 'needs a Segno' }),
    open: async page => {
      await enterApp(page);
      await page.getByRole('button', { name: 'Import a song' }).click();
      await page.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ }).getByLabel('Choose from Files').setInputFiles({
        name: 'ds.abc', mimeType: 'text/plain',
        buffer: Buffer.from('X:1\nT:D.S. without a Segno\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\nC D E F | G A B c | d c B !D.S.!A |]\n'),
      });
      await expect(system(page)).toBeVisible();
    },
  },
  {
    id: 'phone-more-sheet',
    landmark: page => page.getByRole('dialog').getByRole('link', { name: 'Imprint' }),
    open: async page => {
      await sheet(page);
      await page.getByRole('button', { name: 'More' }).click();
    },
  },
];

/** A song with two parts, a melody and a bass. */
const TWO_PARTS = 'e2e/fixtures/two-parts.abc';

/** The Scales and Fingerings pages of the phone and the tablets with their folded settings open (an alto sax has settings on both). */
const TOUCH_RAW: AppState[] = [
  {
    id: 'touch-scales-settings',
    landmark: page => page.getByText('Name keys by'),
    open: async page => {
      await clean(page);
      await page.evaluate(() => localStorage.setItem('fingerscore.scales', JSON.stringify({ inst: 'asax' })));
      await page.goto('/scales');
      await expect(scalesPage(page)).toBeAttached();
      await page.locator('details > summary').filter({ hasText: 'Settings' }).click();
    },
  },
  {
    id: 'touch-fingerings-settings',
    landmark: page => page.getByRole('radiogroup', { name: 'Name notes as' }),
    open: async page => {
      await clean(page, '/fingerings?inst=asax&note=Bb4');
      await page.locator('details > summary').filter({ hasText: 'Settings' }).click();
    },
  },
  // The start page on touch (spec 4–7): the landing page, the Sheets home, New sheet, Choose a part, Show all.
  { id: 'touch-landing', landmark: heading('Learn to play any song with finger scores.'), open: page => clean(page) },
  { id: 'touch-home-empty', landmark: page => page.getByRole('button', { name: 'Import a song' }), open: enterApp },
  { id: 'touch-home-sheets', landmark: page => page.getByRole('region', { name: 'Your sheets' }), open: homeWithSheet },
  {
    id: 'touch-new-sheet',
    landmark: page => page.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ }).getByText('Choose from Files'),
    open: async page => {
      await homeWithSheet(page);
      await page.getByRole('button', { name: '+ New sheet' }).click();
    },
  },
  {
    id: 'touch-choose-part',
    landmark: page => page.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ }).getByRole('button', { name: MAKE }),
    open: async page => {
      await enterApp(page);
      await page.getByRole('button', { name: 'Import a song' }).click();
      await page.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ }).getByLabel('Choose from Files').setInputFiles(TWO_PARTS);
    },
  },
  {
    id: 'touch-show-all',
    landmark: page => page.getByRole('button', { name: 'Delete Auld Lang Syne' }),
    open: async page => {
      await homeWithSheet(page);
      await page.getByRole('link', { name: 'Show all' }).click();
      await page.getByRole('button', { name: 'Edit' }).click();
    },
  },
];

const ready = (state: AppState): AppState => ({
  ...state,
  open: async page => {
    await state.open(page);
    await expect(state.landmark(page).first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
  },
});

export const STATES: AppState[] = RAW.map(ready);
export const PHONE_STATES: AppState[] = PHONE_RAW.map(ready);
/** States of the touch layouts on every touch project; the desktop has no such state. */
export const TOUCH_STATES: AppState[] = TOUCH_RAW.map(ready);

/** Brings the app into the state `id`. */
export async function openState(page: Page, id: string): Promise<void> {
  const state = STATES.find(s => s.id === id);
  if (!state) throw new Error(`unknown state: ${id}`);
  await state.open(page);
}
