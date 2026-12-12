import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { Player } from '../../audio/player';
import { derive } from '../../domain/derive';
import { sampleDoc } from '../../domain/fixture';
import { DEFAULT_PREFS } from '../../domain/transpose';
import type { Doc } from '../../domain/types';
import { ToastHost } from '../../shell/Toast';
import { HISTORY_LIMIT, useApp } from '../../state/store';
import { mkDoc } from '../../test/helpers';
import { fingeringPanelModule } from '../../ui/fingering/useFingeringPanel';
import { panelModules } from './useEditPanelSlot';
import { fitText } from './Inspector';
import { PANEL_KEY } from './useKeysPanel';
import SheetPage, { tabletSheetModule } from '../SheetPage';

const fakePlayer = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), playing: false }));
vi.mock('../../audio/player', async importOriginal => ({
  ...(await importOriginal<typeof import('../../audio/player')>()),
  createPlayer: vi.fn((): Player => fakePlayer),
}));

/** An iPad: a finger on a `width` × `height` viewport. */
function tablet(width: number, height: number) {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', height);
  vi.stubGlobal('matchMedia', vi.fn((q: string) => ({
    matches: q === '(pointer: coarse)',
    addEventListener: () => {},
    removeEventListener: () => {},
  })));
}

const user = userEvent.setup();

async function openDoc(doc: Doc) {
  useApp.setState({ doc, instId: doc.inst, song: null, prefs: DEFAULT_PREFS, past: [], future: [], libraryId: null, savedSnapshot: null, saveError: null });
  render(
    <MemoryRouter initialEntries={['/sheet']}>
      <Routes>
        <Route path="/sheet" element={<SheetPage />} />
        <Route path="*" element={null} />
      </Routes>
      <ToastHost />
    </MemoryRouter>,
  );
  // The tablet sheet is a chunk of its own: wait until it has arrived.
  await act(async () => { await tabletSheetModule.load(); });
}

const notes = () => derive(useApp.getState().doc!, DEFAULT_PREFS).events.filter(e => !e.rest && !e.tiedFrom);
const hit = (id: string) => document.querySelector(`[data-hit="${id}"]`)!;
const toolbar = () => screen.getByRole('group', { name: 'Sheet tools' });
const inspector = () => screen.getByRole('complementary', { name: 'Inspector' });
/** An inspector card's heading line, by its title: what it shows at a glance and the toggle that folds it. */
const cardHead = (title: string) => [...inspector().querySelectorAll('summary')].find(h => h.firstElementChild?.textContent === title)!;
/** The note the Fingering card shows, from its heading line. */
const fingeringOf = (name: string) => within(cardHead('Fingering')).findByText(name);
/** The toolbar's links, buttons and title, in order, by name. */
const toolbarNames = () => [...toolbar().querySelectorAll('a, button, [data-title]')]
  .map(el => el.getAttribute('aria-label') ?? el.textContent);

beforeAll(async () => { await fingeringPanelModule.load(); await panelModules.notes.load(); });
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => vi.unstubAllGlobals());

describe('iPad landscape (1180 × 820)', () => {
  beforeEach(() => tablet(1180, 820));

  it('toolbar: Sidebar, Sheets, the title, Listen with its tempo, Edit, Play mode, Share and more, Inspector', async () => {
    const doc = sampleDoc('asax');
    await openDoc(doc);
    expect(toolbarNames()).toEqual(['Sidebar', 'Sheets', doc.title, 'Listen', 'Tempo', 'Edit', 'Play mode', 'Share and more', 'Inspector']);
    expect(screen.getByRole('link', { name: 'Sheets' })).toHaveAttribute('href', '/');
    // No Undo or Redo outside Edit, and no desktop page bar.
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Fingering' })).toBeNull();
  });

  it('tap a note fills the inspector, no dialog opens', async () => {
    await openDoc(sampleDoc('asax'));
    const withAlts = notes().find(e => e.options.length > 1)!;
    await user.click(hit(withAlts.id));
    const box = inspector();
    expect(await fingeringOf(withAlts.spelled.name)).toBeInTheDocument();
    expect(within(box).getAllByRole('button', { name: /^Alternate 1/ }).length).toBeGreaterThan(0);
    expect(within(box).getByRole('link', { name: 'Open in Fingerings ↗' })).toBeInTheDocument();
    // Keys by finger starts folded behind its heading.
    const keys = within(box).getByText('Keys by finger').closest('details')!;
    expect(keys).not.toHaveAttribute('open');
    await user.click(within(box).getByText('Keys by finger'));
    expect(keys).toHaveAttribute('open');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: /⇅/ })).toBeNull();
  });

  it('every inspector section is a card that folds from its heading line; a tapped note opens the Fingering card', async () => {
    await openDoc(sampleDoc('asax'));
    const card = (title: string) => cardHead(title).parentElement!;
    expect([...inspector().querySelectorAll(':scope > details')].map(d => d.querySelector('summary')!.firstElementChild!.textContent)).toEqual(['Fingering', 'Key']);
    expect(card('Fingering')).toHaveAttribute('open');
    await user.click(cardHead('Fingering'));
    expect(card('Fingering')).not.toHaveAttribute('open');
    await user.click(hit(notes()[2].id));
    await fingeringOf(notes()[2].spelled.name);
    expect(card('Fingering')).toHaveAttribute('open');
  });

  it('a second tap on the selected note unselects it, as on the desktop', async () => {
    await openDoc(sampleDoc('asax'));
    const [first] = notes();
    await user.click(hit(first.id));
    await fingeringOf(first.spelled.name);
    expect(document.querySelector('[data-mark="selected"]')).toBeInTheDocument();
    await user.click(hit(first.id));
    expect(document.querySelector('[data-mark="selected"]')).toBeNull();
  });

  it('no selection shows "No note selected"', async () => {
    await openDoc(sampleDoc('asax'));
    const box = inspector();
    expect(within(box).getByText('No note selected')).toBeInTheDocument();
    expect(within(box).getByText('Tap a note to see its fingering here.')).toBeInTheDocument();
    // The key, folded to one line with its fit check; the transposition and the range open from it.
    const keyLine = cardHead('Key');
    const { writtenKey } = derive(useApp.getState().doc!, DEFAULT_PREFS);
    expect(keyLine.textContent).toBe(`Key${writtenKey}every note fits`);
    expect(keyLine.parentElement).not.toHaveAttribute('open');
    await user.click(keyLine);
    expect(keyLine.parentElement).toHaveAttribute('open');
    expect(within(box).getByRole('button', { name: 'One semitone up' })).toBeVisible();
    expect(within(box).getByText(/^This song: /)).toBeInTheDocument();
    // The instrument and Show on sheet are set once a sheet: they are in the ⋯ menu.
    expect(within(box).queryByRole('combobox', { name: 'Fingerings for' })).toBeNull();
    expect(within(box).queryByRole('checkbox', { name: 'Lyrics' })).toBeNull();
    // Lyrics & chords is an Edit card.
    expect(within(box).queryByText('Lyrics & chords')).toBeNull();
  });

  it('picking an alternate in the inspector shows an undo toast', async () => {
    await openDoc(sampleDoc('asax'));
    const withAlts = notes().find(e => e.options.length > 1)!;
    await user.click(hit(withAlts.id));
    await user.click((await within(inspector()).findAllByRole('button', { name: /^Alternate 1/ }))[0]);
    expect(useApp.getState().doc!.fingering[withAlts.id]).toBe(1);
    expect(screen.getByText('Fingering changed')).toBeInTheDocument();
  });

  it('the undo toast shows when the history is full and a pick drops its oldest step', async () => {
    const doc = sampleDoc('asax');
    await openDoc(doc);
    act(() => useApp.setState({ past: Array.from({ length: HISTORY_LIMIT }, () => doc) }));
    const withAlts = notes().find(e => e.options.length > 1)!;
    await user.click(hit(withAlts.id));
    await user.click((await within(inspector()).findAllByRole('button', { name: /^Alternate 1/ }))[0]);
    expect(useApp.getState().past).toHaveLength(HISTORY_LIMIT);
    expect(screen.getByText('Fingering changed')).toBeInTheDocument();
  });

  it('a tied continuation selected in Edit shows its tied note in the inspector after Done', async () => {
    await openDoc(mkDoc([{ ev: [[67, 12], [66, 12, { tie: true }], [66, 12], [72, 12]] }]));
    const tied = derive(useApp.getState().doc!, DEFAULT_PREFS).events;
    await user.click(within(toolbar()).getByRole('button', { name: 'Edit' }));
    await user.click(hit(tied[2].id));
    await user.click(within(toolbar()).getByRole('button', { name: 'Done' }));
    expect(await fingeringOf(tied[1].spelled.name)).toBeInTheDocument();
  });

  it('Edit enters today\'s Edit mode', async () => {
    await openDoc(sampleDoc('asax'));
    await user.click(within(toolbar()).getByRole('button', { name: 'Edit' }));
    const modes = screen.getByRole('radiogroup', { name: 'Mode' });
    expect(within(modes).getAllByRole('radio').map(r => r.textContent)).toEqual(['Edit notes', 'Lyrics', 'Chords']);
    expect(within(modes).getByRole('radio', { name: 'Edit notes' })).toHaveAttribute('aria-checked', 'true');
    expect(within(toolbar()).getByRole('button', { name: 'Undo' })).toBeInTheDocument();
    expect(within(toolbar()).getByRole('button', { name: 'Redo' })).toBeInTheDocument();
    expect(within(toolbar()).getByRole('button', { name: 'Done' })).toBeInTheDocument();
    expect(within(inspector()).getByText('Lyrics & chords')).toBeInTheDocument();
    // A tap on a note opens today's panel under its system, at 1:1.
    await user.click(hit(notes()[0].id));
    expect(await screen.findByRole('group', { name: 'Edit notes panel' })).toBeInTheDocument();
    await user.click(within(toolbar()).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('radiogroup', { name: 'Mode' })).toBeNull();
    expect(within(toolbar()).getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('edit panels stay at 1:1 under the zoomed system, inside its width', async () => {
    // A paper column 600 px wide: 568 px for the systems, 860 units at zoom 0.66.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
    const bar = { ev: [[67, 12], [69, 12], [71, 12], [72, 12]] as [number, number][] };
    await openDoc(mkDoc([bar, bar, bar, bar]));
    expect((document.querySelector('[data-systems]') as HTMLElement).style.zoom).toBe('0.66');
    await user.click(within(toolbar()).getByRole('button', { name: 'Edit' }));
    const last = notes()[notes().length - 1];
    await user.click(hit(last.id));
    const panel = await screen.findByRole('group', { name: 'Edit notes panel' });
    const slot = panel.closest('[data-under-system]') as HTMLElement;
    expect(Number(slot.style.zoom)).toBeCloseTo(1 / 0.66);
    // The last note ends the only line: the panel ends at the system's right edge, 860 × 0.66 px at 1:1.
    expect(panel.style.left).toBe(`${Math.round(860 * 0.66 - 360)}px`);
    vi.restoreAllMocks();
  });

  it('keyboard keys work on the tablet sheet', async () => {
    await openDoc(mkDoc([{ ev: [[67, 12], [69, 12], [71, 12], [72, 12]] }]));
    const [first, second] = notes();
    await user.click(hit(first.id));
    expect(await fingeringOf(first.spelled.name)).toBeInTheDocument();
    screen.getByRole('group', { name: /Sheet music/ }).focus();
    await user.keyboard('{ArrowRight}');
    expect(await fingeringOf(second.spelled.name)).toBeInTheDocument();
  });

  it('a note selected by keyboard fills the inspector', async () => {
    await openDoc(mkDoc([{ ev: [[67, 12], [69, 12], [71, 12], [72, 12]] }]));
    screen.getByRole('group', { name: /Sheet music/ }).focus();
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(cardHead('Fingering').textContent).not.toBe('Fingering'));
  });

  it('inspector button hides and shows the inspector', async () => {
    await openDoc(sampleDoc('asax'));
    const button = within(toolbar()).getByRole('button', { name: 'Inspector' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    await user.click(button);
    expect(screen.queryByRole('complementary', { name: 'Inspector' })).toBeNull();
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await user.click(button);
    expect(inspector()).toBeInTheDocument();
  });

  it('Share and more opens a popover with the More items; Done closes it', async () => {
    const doc = sampleDoc('asax');
    await openDoc(doc);
    const more = within(toolbar()).getByRole('button', { name: 'Share and more' });
    await user.click(more);
    const pop = screen.getByRole('dialog', { name: doc.title });
    for (const name of ['Save as PDF', 'Print', 'Download']) expect(within(pop).getByRole('button', { name })).toBeInTheDocument();
    expect(within(pop).getByText('Detected in file')).toBeInTheDocument();
    expect(within(pop).getByRole('link', { name: 'Imprint' })).toBeInTheDocument();
    // The tablet keeps the instrument and Show on sheet here, out of the inspector.
    expect(within(pop).getByRole('combobox', { name: 'Fingerings for' })).toBeInTheDocument();
    expect(within(pop).getByRole('checkbox', { name: 'Lyrics' })).toBeInTheDocument();
    await user.click(within(pop).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(more).toHaveFocus();
    await user.click(more);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a known keyboard gets the Keys button; ? opens the shortcuts in the inspector\'s place and remembers it', async () => {
    await openDoc(sampleDoc('asax'));
    expect(within(toolbar()).queryByRole('button', { name: 'Keys' })).toBeNull();
    screen.getByRole('group', { name: /Sheet music/ }).focus();
    await user.keyboard('?');
    expect(within(toolbar()).getByRole('button', { name: 'Keys' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Keyboard shortcuts' })).toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'Inspector' })).toBeNull();
    expect(localStorage.getItem(PANEL_KEY)).toBe('open');
    // The inspector button brings the inspector back.
    await user.click(within(toolbar()).getByRole('button', { name: 'Inspector' }));
    expect(inspector()).toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'Keyboard shortcuts' })).toBeNull();
  });

  it('opens with the shortcuts as they were stored', async () => {
    localStorage.setItem(PANEL_KEY, 'open');
    await openDoc(sampleDoc('asax'));
    screen.getByRole('group', { name: /Sheet music/ }).focus();
    await user.keyboard('{Shift}');
    expect(screen.getByRole('complementary', { name: 'Keyboard shortcuts' })).toBeInTheDocument();
  });
});

describe('fitText', () => {
  it('names notes out of range first, then hard notes, else that every note fits', () => {
    expect(fitText({ bad: 2, ext: 1 })).toBe('2 notes out of range');
    expect(fitText({ bad: 1, ext: 0 })).toBe('1 note out of range');
    expect(fitText({ bad: 0, ext: 3 })).toBe('3 hard notes');
    expect(fitText({ bad: 0, ext: 1 })).toBe('1 hard note');
    expect(fitText({ bad: 0, ext: 0 })).toBe('every note fits');
  });
});

describe('iPad portrait (820 × 1180)', () => {
  beforeEach(() => tablet(820, 1180));

  it('Play mode is an icon with its name', async () => {
    const doc = sampleDoc('asax');
    await openDoc(doc);
    expect(toolbarNames()).toEqual(['Sidebar', 'Sheets', doc.title, 'Listen', 'Tempo', 'Edit', 'Play mode', 'Share and more', 'Inspector']);
    const play = within(toolbar()).getByRole('button', { name: 'Play mode' });
    expect(play).toHaveAttribute('aria-label', 'Play mode');
    expect(play.textContent).toBe('');
  });

  it('portrait shows the inspector beside the paper, as landscape does', async () => {
    await openDoc(sampleDoc('asax'));
    const box = inspector();
    const paper = screen.getByTestId('paper');
    expect(paper.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // One column, as in landscape: the note, then the key on one line.
    expect(within(box).getByText('No note selected')).toBeInTheDocument();
    expect(cardHead('Fingering').parentElement).toHaveAttribute('open');
    expect(cardHead('Key').parentElement).not.toHaveAttribute('open');
  });

  it('a note tapped while the inspector is hidden brings it back', async () => {
    await openDoc(sampleDoc('asax'));
    await user.click(within(toolbar()).getByRole('button', { name: 'Inspector' }));
    expect(screen.queryByRole('complementary', { name: 'Inspector' })).toBeNull();
    await user.click(hit(notes()[0].id));
    expect(inspector()).toBeInTheDocument();
  });
});
