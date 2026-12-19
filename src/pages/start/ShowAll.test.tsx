import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router';
import { sampleDoc } from '../../domain/fixture';
import { serializeLibrary } from '../../domain/persistence';
import { DEFAULT_PREFS } from '../../domain/transpose';
import { ToastHost } from '../../shell/Toast';
import { listEntries, saveEntry } from '../../state/library';
import { useApp } from '../../state/store';
import Start, { touchStartModule } from '../Start';
import { showAllModule } from './TouchStart';

/** A finger on a `width` × `height` viewport: 390 × 844 is a phone, 1180 × 820 an iPad in landscape. */
function touch(width: number, height: number) {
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

/** Saves `n` sheets, "Sheet 1" the oldest; odd ones for alto sax, even ones for flute. */
function saveSheets(n: number) {
  for (let i = 1; i <= n; i++) {
    saveEntry({ ...sampleDoc(i % 2 ? 'asax' : 'fl'), title: `Sheet ${i}` }, null, new Date(Date.UTC(2026, 10, 22, 10, i)));
  }
}

let where = '';
let how = '';
function Probe() {
  const loc = useLocation();
  where = loc.pathname + loc.search;
  how = useNavigationType();
  return null;
}

async function renderAll(at: string | { pathname: string; search: string; state: unknown } = '/?view=all') {
  render(
    <MemoryRouter initialEntries={[at]}>
      <Routes><Route path="*" element={<><Start /><Probe /><ToastHost /></>} /></Routes>
    </MemoryRouter>,
  );
  // The touch layout and Show all are chunks of their own: wait until both have arrived.
  await act(async () => { await touchStartModule.load(); await showAllModule.load(); });
}

const list = () => screen.getByRole('region', { name: 'Your sheets' });
/** The sheets listed, by title. */
const titles = () => within(list()).getAllByRole('listitem').map(li => li.querySelector('strong')!.textContent);

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem('fingerscore.entered', '1');
  useApp.setState({ instId: 'asax', prefs: DEFAULT_PREFS, song: null, doc: null });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('Show all on the phone (390 × 844)', () => {
  beforeEach(() => touch(390, 844));

  it('lists all 6 sheets under the large title "Your sheets", with ‹ Sheets and Edit above it', async () => {
    saveSheets(6);
    await renderAll();
    const h1 = screen.getByRole('heading', { level: 1, name: 'Your sheets' });
    expect(h1.className).not.toMatch(/srOnly/);
    const back = screen.getByRole('link', { name: '‹ Sheets' });
    const edit = screen.getByRole('button', { name: 'Edit' });
    expect(back.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(edit.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(titles()).toEqual(['Sheet 6', 'Sheet 5', 'Sheet 4', 'Sheet 3', 'Sheet 2', 'Sheet 1']);
    expect(screen.getByRole('button', { name: 'Export all as JSON' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Import sheets' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Sort' })).toHaveValue('recent');
    expect(screen.queryByRole('button', { name: /^Delete / })).toBeNull();
  });

  it('a search narrows the list; a family chip filters it', async () => {
    saveSheets(6);
    await renderAll();
    const search = screen.getByRole('searchbox', { name: 'Search your sheets' });
    expect(search).toHaveAttribute('placeholder', 'Search titles or instruments');
    await user.type(search, 'Sheet 3');
    expect(titles()).toEqual(['Sheet 3']);
    await user.clear(search);
    const chips = screen.getByRole('group', { name: 'Filter by instrument' });
    expect(within(chips).getByRole('button', { name: 'All 6' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(within(chips).getByRole('button', { name: /^Flute/ }));
    expect(titles()).toEqual(['Sheet 6', 'Sheet 4', 'Sheet 2']);
    await user.type(search, 'zzz');
    expect(screen.getByText('No sheets match your search.')).toBeInTheDocument();
  });

  it('Edit shows 6 delete buttons and turns into Done; Delete asks, the row goes, Undo brings it back', async () => {
    saveSheets(6);
    await renderAll();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getAllByRole('button', { name: /^Delete Sheet / })).toHaveLength(6);
    await user.click(screen.getByRole('button', { name: 'Delete Sheet 4' }));
    const confirm = screen.getByRole('group', { name: 'Delete Sheet 4?' });
    expect(within(confirm).getByRole('button', { name: 'Delete' })).toHaveFocus();
    // The confirm stands in place of the sheet's controls.
    expect(screen.queryByRole('link', { name: 'Play mode: Sheet 4' })).toBeNull();
    await user.click(within(confirm).getByRole('button', { name: 'Keep' }));
    expect(screen.getByRole('button', { name: 'Delete Sheet 4' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Delete Sheet 4' }));
    await user.click(within(screen.getByRole('group', { name: 'Delete Sheet 4?' })).getByRole('button', { name: 'Delete' }));
    expect(titles()).toEqual(['Sheet 6', 'Sheet 5', 'Sheet 3', 'Sheet 2', 'Sheet 1']);
    expect(listEntries()).toHaveLength(5);
    expect(screen.getByText('Deleted "Sheet 4"')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(titles()).toEqual(['Sheet 6', 'Sheet 5', 'Sheet 4', 'Sheet 3', 'Sheet 2', 'Sheet 1']);
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('button', { name: /^Delete Sheet / })).toBeNull();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('after a delete, focus moves to the next sheet', async () => {
    saveSheets(3);
    await renderAll();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('button', { name: 'Delete Sheet 2' }));
    await user.click(within(screen.getByRole('group', { name: 'Delete Sheet 2?' })).getByRole('button', { name: 'Delete' }));
    // The toast takes focus on Undo and gives it back to the neighbour when it goes.
    await user.keyboard('{Escape}');
    expect(screen.getByRole('link', { name: /^Sheet 1/ })).toHaveFocus();
  });

  it('reached by address, ‹ Sheets replaces Show all with the home', async () => {
    saveSheets(2);
    await renderAll();
    await user.click(screen.getByRole('link', { name: '‹ Sheets' }));
    expect(where).toBe('/');
    expect(how).toBe('REPLACE');
    expect(screen.getByRole('heading', { level: 1, name: 'Sheets' })).toBeInTheDocument();
  });

  it('opened from the home, ‹ Sheets goes back, so the history holds the home once', async () => {
    saveSheets(2);
    await renderAll('/');
    await user.click(screen.getByRole('link', { name: 'Show all' }));
    expect(where).toBe('/?view=all');
    await user.click(screen.getByRole('link', { name: '‹ Sheets' }));
    expect(where).toBe('/');
    expect(how).toBe('POP');
    expect(screen.getByRole('heading', { level: 1, name: 'Sheets' })).toBeInTheDocument();
  });

  it('a library import keeps ‹ Sheets as Back after its note is cleared from the history', async () => {
    saveSheets(2);
    await renderAll({ pathname: '/', search: '?view=all', state: { fromHome: true, libraryNote: '2 sheets added to your sheets' } });
    expect(screen.getByText('✓ 2 sheets added to your sheets')).toBeInTheDocument();
    const back = screen.getByRole('link', { name: '‹ Sheets' });
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    back.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
  });

  it('shows the note a library import from New sheet brought along', async () => {
    saveSheets(2);
    await renderAll({ pathname: '/', search: '?view=all', state: { libraryNote: '2 sheets added to your sheets' } });
    expect(screen.getByText('✓ 2 sheets added to your sheets')).toBeInTheDocument();
  });

  it('Import sheets adds a library and says so', async () => {
    saveSheets(1);
    await renderAll();
    const text = serializeLibrary([1, 2].map(n => ({ title: `L${n}`, inst: '', key: '', fam: '', savedAt: `2026-11-2${n}T10:00:00.000Z`, doc: { ...sampleDoc('fl'), title: `L${n}` } })));
    await user.upload(screen.getByLabelText('Import sheets'), new File([text], 'lib.json', { type: 'application/json' }));
    await waitFor(() => expect(titles()).toEqual(['Sheet 1', 'L2', 'L1']));
    expect(screen.getByText(/^✓ 2 sheets added/)).toBeInTheDocument();
  });
});

describe('Show all on the tablet (1180 × 820)', () => {
  beforeEach(() => touch(1180, 820));

  it('a toolbar with ‹ Sheets, the title and Edit; the sheets as cards, each deletable in Edit', async () => {
    saveSheets(6);
    await renderAll();
    const bar = screen.getByRole('group', { name: 'Your sheets tools' });
    expect(within(bar).getByRole('link', { name: '‹ Sheets' })).toHaveAttribute('href', '/');
    expect(within(bar).getByRole('heading', { level: 1, name: 'Your sheets' })).toBeInTheDocument();
    expect(titles()).toHaveLength(6);
    expect(within(list()).getAllByRole('link', { name: /^Open Sheet / })).toHaveLength(6);
    await user.click(within(bar).getByRole('button', { name: 'Edit' }));
    expect(screen.getAllByRole('button', { name: /^Delete Sheet / })).toHaveLength(6);
    expect(within(bar).getByRole('button', { name: 'Done' })).toBeInTheDocument();
  });
});
