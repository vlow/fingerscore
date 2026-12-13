import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { Player } from '../../audio/player';
import { derive } from '../../domain/derive';
import { sampleDoc } from '../../domain/fixture';
import { displayName, inst } from '../../domain/instruments';
import { DEFAULT_PREFS } from '../../domain/transpose';
import type { Doc, InstId } from '../../domain/types';
import { ToastHost } from '../../shell/Toast';
import { useApp } from '../../state/store';
import { mkDoc } from '../../test/helpers';
import { PANEL_KEY } from './useKeysPanel';
import { fingeringPanelModule } from '../../ui/fingering/useFingeringPanel';
import SheetPage, { phoneSheetModule } from '../SheetPage';

const fakePlayer = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), playing: false }));
vi.mock('../../audio/player', async importOriginal => ({
  ...(await importOriginal<typeof import('../../audio/player')>()),
  createPlayer: vi.fn((): Player => fakePlayer),
}));

/** A viewport of `width` × 844 whose primary pointer is coarse (a finger) or fine (a mouse). */
function viewport(width: number, coarse: boolean) {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', 844);
  vi.stubGlobal('matchMedia', vi.fn((q: string) => ({
    matches: q === (coarse ? '(pointer: coarse)' : '(pointer: fine)'),
    addEventListener: () => {},
    removeEventListener: () => {},
  })));
}

const user = userEvent.setup();

async function openDoc(doc: Doc, instId: InstId = doc.inst) {
  useApp.setState({ doc, instId, song: null, prefs: DEFAULT_PREFS, past: [], future: [], libraryId: null, savedSnapshot: null, saveError: null });
  render(
    <MemoryRouter initialEntries={['/sheet']}>
      <Routes>
        <Route path="/sheet" element={<SheetPage />} />
        <Route path="*" element={null} />
      </Routes>
      <ToastHost />
    </MemoryRouter>,
  );
  // The phone sheet is a chunk of its own: wait until it has arrived.
  await act(async () => { await phoneSheetModule.load(); });
}

const notes = () => derive(useApp.getState().doc!, DEFAULT_PREFS).events.filter(e => !e.rest && !e.tiedFrom);
const hit = (id: string) => document.querySelector(`[data-hit="${id}"]`)!;
const toolbar = () => screen.getByRole('group', { name: 'Sheet tools' });

beforeAll(async () => { await fingeringPanelModule.load(); });
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => vi.unstubAllGlobals());

describe('phone (a finger at 390 px)', () => {
  beforeEach(() => viewport(390, true));

  it('top bar: Sheets, the title and More; the instrument and key line with Change; Key, Listen and Play mode below', async () => {
    const doc = sampleDoc('asax');
    await openDoc(doc);
    expect(screen.getByRole('link', { name: 'Sheets' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('heading', { level: 1, name: doc.title })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument();
    const derived = derive(doc, DEFAULT_PREFS);
    expect(screen.getByRole('button', { name: `${displayName(inst('asax'))} · ${derived.writtenKey} Change` })).toBeInTheDocument();
    // Listen has the tempo's ▾ beside it; there is no Edit.
    expect(within(toolbar()).getAllByRole('button').map(b => b.getAttribute('aria-label') ?? b.textContent)).toEqual([
      'Key', 'Listen', 'Tempo', 'Play mode',
    ]);
    expect(screen.queryByRole('button', { name: /Edit/ })).toBeNull();
    expect(screen.queryByRole('radiogroup')).toBeNull();
  });

  it('the Key sheet holds the instrument, the key, the fit check, key chips and Show on sheet; a chip sets that key', async () => {
    await openDoc(sampleDoc('asax'));
    await user.click(within(toolbar()).getByRole('button', { name: 'Key' }));
    const sheet = screen.getByRole('dialog', { name: 'Key' });
    expect(within(sheet).getByRole('combobox', { name: 'Fingerings for' })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'One semitone up' })).toBeInTheDocument();
    expect(within(sheet).getByText(/^This song: /)).toBeInTheDocument();
    expect(within(sheet).getByRole('checkbox', { name: 'Lyrics' })).toBeInTheDocument();
    const chips = within(within(sheet).getByRole('group', { name: 'Keys that fit your instrument' })).getAllByRole('button');
    expect(chips.length).toBeGreaterThan(0);
    expect(new Set(chips.map(c => c.textContent)).size).toBe(chips.length);
    const other = chips.find(c => c.getAttribute('aria-pressed') === 'false')!;
    await user.click(other);
    expect(derive(useApp.getState().doc!, DEFAULT_PREFS).writtenKey).toBe(other.textContent);
    expect(other).toHaveAttribute('aria-pressed', 'true');
  });

  it('tap a note opens the Note sheet', async () => {
    await openDoc(sampleDoc('asax'));
    const withAlts = notes().find(e => e.options.length > 1)!;
    await user.click(hit(withAlts.id));
    const sheet = await screen.findByRole('dialog', { name: `${withAlts.spelled.name} · fingering` });
    expect(within(sheet).getAllByRole('button', { name: /^Alternate 1/ }).length).toBeGreaterThan(0);
    expect(within(sheet).getByRole('link', { name: 'Open in Fingerings ↗' })).toBeInTheDocument();
    expect(document.querySelector('[data-mark="selected"]')).toBeInTheDocument();
    // In touch layouts there are no ⇅ pills on the paper.
    expect(screen.queryByRole('button', { name: /⇅/ })).toBeNull();
  });

  it('picking an alternate shows an undo toast', async () => {
    await openDoc(sampleDoc('asax'));
    const withAlts = notes().find(e => e.options.length > 1)!;
    await user.click(hit(withAlts.id));
    const sheet = await screen.findByRole('dialog', { name: `${withAlts.spelled.name} · fingering` });
    await user.click(within(sheet).getAllByRole('button', { name: /^Alternate 1/ })[0]);
    expect(useApp.getState().doc!.fingering[withAlts.id]).toBe(1);
    expect(screen.getByText('Fingering changed')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(useApp.getState().doc!.fingering[withAlts.id]).toBeUndefined();
  });

  it('shows the lyric under the note name', async () => {
    const doc = mkDoc([{ ev: [[67, 12], [0, 12], [69, 12], [71, 12]] }]);
    doc.score[0].ev[0].l = 'Should';
    await openDoc(doc);
    await user.click(hit('t1'));
    const sheet = await screen.findByRole('dialog', { name: /· fingering$/ });
    expect(within(sheet).getByText('Should')).toBeInTheDocument();
  });

  it('a rest selected shows Rest', async () => {
    await openDoc(mkDoc([{ ev: [[67, 12], [0, 12], [69, 12], [71, 12]] }]));
    await user.click(hit('t2'));
    const sheet = await screen.findByRole('dialog', { name: 'Rest' });
    expect(within(sheet).getByText(/A rest: no fingering/)).toBeInTheDocument();
  });

  it('‹ › skip rests', async () => {
    await openDoc(mkDoc([{ ev: [[67, 12], [0, 12], [69, 12], [71, 12]] }]));
    await user.click(hit('t1'));
    const [first, second] = notes();
    const sheet = await screen.findByRole('dialog', { name: `${first.spelled.name} · fingering` });
    await user.click(within(sheet).getByRole('button', { name: 'Next note' }));
    expect(screen.getByRole('dialog', { name: `${second.spelled.name} · fingering` })).toBeInTheDocument();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Previous note' }));
    expect(screen.getByRole('dialog', { name: `${first.spelled.name} · fingering` })).toBeInTheDocument();
  });

  it('More sheet holds the Imprint link', async () => {
    const doc = sampleDoc('asax');
    await openDoc(doc);
    await user.click(screen.getByRole('button', { name: 'More' }));
    const sheet = screen.getByRole('dialog', { name: doc.title });
    expect(within(sheet).getByRole('link', { name: 'Imprint' })).toHaveAttribute('href', '/imprint');
    for (const name of ['Save as PDF', 'Print', 'Download']) expect(within(sheet).getByRole('button', { name })).toBeInTheDocument();
    expect(within(sheet).getByText('Detected in file')).toBeInTheDocument();
  });

  it('Share hidden without file sharing', async () => {
    vi.stubGlobal('navigator', { ...navigator, canShare: undefined });
    await openDoc(sampleDoc('asax'));
    await user.click(screen.getByRole('button', { name: 'More' }));
    expect(screen.queryByRole('button', { name: 'Share…' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Download' })).toBeInTheDocument();
  });

  it('Share shown where the browser can share the file', async () => {
    vi.stubGlobal('navigator', { ...navigator, canShare: () => true, share: vi.fn(async () => {}) });
    await openDoc(sampleDoc('asax'));
    await user.click(screen.getByRole('button', { name: 'More' }));
    await user.click(screen.getByRole('button', { name: 'Share…' }));
    expect(navigator.share).toHaveBeenCalledWith(expect.objectContaining({ files: [expect.any(File)] }));
  });

  it('Share stays quiet when the share sheet is cancelled, and says so when sharing fails', async () => {
    const share = vi.fn(async () => { throw new DOMException('Share canceled', 'AbortError'); });
    vi.stubGlobal('navigator', { ...navigator, canShare: () => true, share });
    await openDoc(sampleDoc('asax'));
    await user.click(screen.getByRole('button', { name: 'More' }));
    await user.click(screen.getByRole('button', { name: 'Share…' }));
    await act(async () => {});
    expect(screen.queryByText('Could not share this sheet.')).toBeNull();
    share.mockImplementation(async () => { throw new DOMException('Permission denied', 'NotAllowedError'); });
    await user.click(screen.getByRole('button', { name: 'Share…' }));
    expect(await screen.findByText('Could not share this sheet.')).toBeInTheDocument();
  });

  it('a window narrowed to a phone in Edit leaves Edit', async () => {
    viewport(1300, false);
    await openDoc(sampleDoc('asax'));
    await user.click(screen.getByRole('radio', { name: 'Edit notes' }));
    viewport(390, true);
    await act(async () => { window.dispatchEvent(new Event('resize')); await phoneSheetModule.load(); });
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Edit notes panel' })).toBeNull();
    const [first] = notes();
    await user.click(hit(first.id));
    expect(await screen.findByRole('dialog', { name: `${first.spelled.name} · fingering` })).toBeInTheDocument();
  });

  it('the tempo field opens from the ▾ beside Listen', async () => {
    await openDoc(sampleDoc('asax'));
    expect(screen.queryByRole('slider')).toBeNull();
    await user.click(within(toolbar()).getByRole('button', { name: 'Tempo' }));
    expect(screen.getByRole('slider')).toBeInTheDocument();
  });
});

describe('mouse at 700 px wide', () => {
  beforeEach(() => viewport(700, false));

  it('a second tap on the selected note unselects it, as on the desktop', async () => {
    await openDoc(sampleDoc('asax'));
    const [first] = notes();
    await user.click(hit(first.id));
    await screen.findByRole('dialog', { name: `${first.spelled.name} · fingering` });
    await user.keyboard('{Escape}');
    expect(document.querySelector('[data-mark="selected"]')).toBeInTheDocument();
    await user.click(hit(first.id));
    expect(document.querySelector('[data-mark="selected"]')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a click on a note opens the Note sheet; Esc closes it and focus returns to the paper', async () => {
    await openDoc(sampleDoc('asax'));
    const [first] = notes();
    await user.click(hit(first.id));
    await screen.findByRole('dialog', { name: `${first.spelled.name} · fingering` });
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('group', { name: /Sheet music/ })).toHaveFocus();
  });

  it('a known keyboard gets the Keys button; ? opens the Keys sheet and leaves the desktop panel\'s stored state alone', async () => {
    localStorage.setItem(PANEL_KEY, 'open');
    await openDoc(sampleDoc('asax'));
    // The stored state is the docked panel's: the phone starts with its sheet closed.
    expect(screen.queryByRole('dialog', { name: 'Keys' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Keys' })).toBeInTheDocument();
    await user.keyboard('?');
    const sheet = screen.getByRole('dialog', { name: 'Keys' });
    expect(within(sheet).getByRole('searchbox', { name: 'Find a key or action' })).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog', { name: 'Keys' })).toBeNull();
    expect(localStorage.getItem(PANEL_KEY)).toBe('open');
  });
});

describe('desktop (a mouse at 1300 px)', () => {
  beforeEach(() => viewport(1300, false));

  it('keeps the desktop page', async () => {
    await openDoc(sampleDoc('asax'));
    expect(screen.getByRole('button', { name: 'Fingering' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Sheet tools' })).toBeNull();
  });
});
