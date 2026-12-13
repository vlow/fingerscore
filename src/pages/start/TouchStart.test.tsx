import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { sampleDoc } from '../../domain/fixture';
import { DEFAULT_PREFS } from '../../domain/transpose';
import TabletFrame from '../../shell/frame/TabletFrame';
import { listEntries, saveEntry } from '../../state/library';
import { useApp } from '../../state/store';
import Start, { touchStartModule } from '../Start';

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

/** Saves `n` sheets, "Sheet 1" the oldest. */
function saveSheets(n: number) {
  for (let i = 1; i <= n; i++) saveEntry({ ...sampleDoc('asax'), title: `Sheet ${i}` }, null, new Date(Date.UTC(2026, 10, 22, 10, i)));
}

async function renderStart({ frame = false } = {}) {
  const page = <Start />;
  render(<MemoryRouter initialEntries={['/']}>{frame ? <TabletFrame>{page}</TabletFrame> : page}</MemoryRouter>);
  // The touch layout is a chunk of its own: wait until it has arrived.
  await act(async () => { await touchStartModule.load(); });
}

const yourSheets = () => screen.getByRole('region', { name: 'Your sheets' });
const sheetLinks = () => within(yourSheets()).getAllByRole('link').filter(a => /^\/sheet\?id=[^&]+$/.test(a.getAttribute('href')!));
const playLinks = () => within(yourSheets()).getAllByRole('link', { name: /^Play mode: / });

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  useApp.setState({ instId: 'asax', prefs: DEFAULT_PREFS, song: null, doc: null });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('phone (390 × 844)', () => {
  beforeEach(() => touch(390, 844));

  it('lists the 4 newest sheets as rows, each with its Play mode link; Show all and New sheet', async () => {
    saveSheets(5);
    await renderStart();
    expect(screen.getByRole('heading', { level: 1, name: 'Sheets' }).className).toMatch(/srOnly/);
    const ids = listEntries().slice(0, 4).map(e => e.id);
    expect(sheetLinks().map(a => a.getAttribute('href'))).toEqual(ids.map(id => `/sheet?id=${encodeURIComponent(id)}`));
    expect(sheetLinks().map(a => a.textContent!.slice(0, 7))).toEqual(['Sheet 5', 'Sheet 4', 'Sheet 3', 'Sheet 2']);
    expect(sheetLinks()[0]).toHaveTextContent(/Alto sax in E♭ · [A-G][♯♭]? major · /);
    expect(playLinks().map(a => a.getAttribute('aria-label'))).toEqual(['Play mode: Sheet 5', 'Play mode: Sheet 4', 'Play mode: Sheet 3', 'Play mode: Sheet 2']);
    expect(playLinks()[0]).toHaveAttribute('href', `/sheet?id=${encodeURIComponent(ids[0])}&mode=play`);
    expect(within(yourSheets()).getByRole('link', { name: 'Show all' })).toHaveAttribute('href', '/?view=all');
    expect(screen.getByRole('button', { name: '+ New sheet' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'Import a song' })).toBeNull();
  });

  it('with no sheet yet: Import a song and Try a sample in place of Your sheets; the tunes follow', async () => {
    await renderStart();
    expect(screen.queryByRole('region', { name: 'Your sheets' })).toBeNull();
    expect(screen.queryByRole('button', { name: '+ New sheet' })).toBeNull();
    const imp = screen.getByRole('button', { name: 'Import a song' });
    expect(screen.getByRole('button', { name: 'Try a sample' })).toBeInTheDocument();
    await user.click(imp);
    expect(imp).toHaveAttribute('aria-expanded', 'true');
    const tunes = screen.getByRole('group', { name: 'Start with a tune' });
    expect(within(tunes).getAllByRole('button').map(b => b.getAttribute('aria-label'))).toEqual([
      'Open Auld Lang Syne', 'Open Greensleeves', 'Open Amazing Grace', 'Open When the Saints', 'Open Ode to Joy',
    ]);
    expect(within(tunes).getByRole('button', { name: 'Open Greensleeves' })).toHaveTextContent('English · 6/8');
  });

  it('I play: the instrument menu changes the preferred instrument', async () => {
    await renderStart();
    expect(screen.getByText('I play')).toBeInTheDocument();
    const menu = screen.getByRole('combobox', { name: 'Instrument' });
    expect(menu).toHaveValue('asax');
    expect(menu.parentElement).toHaveTextContent(/^Alto sax \(E♭\)/);
    await user.selectOptions(menu, 'cl');
    expect(useApp.getState().instId).toBe('cl');
  });

  it('a tap on a tune opens it; a failed tune shows its error above the tunes', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, statusText: 'Not Found' })));
    await renderStart();
    await user.click(screen.getByRole('button', { name: 'Open Ode to Joy' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Ode_to_Joy.abc');
    expect(alert.compareDocumentPosition(screen.getByRole('group', { name: 'Start with a tune' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('tablet (1180 × 820)', () => {
  beforeEach(() => touch(1180, 820));

  it('a toolbar with Sidebar and New sheet, the frame adds no sidebar button; 3 cards with Open and Play mode', async () => {
    saveSheets(5);
    await renderStart({ frame: true });
    const bar = screen.getByRole('group', { name: 'Sheets tools' });
    expect(within(bar).getAllByRole('button').map(b => b.getAttribute('aria-label') ?? b.textContent)).toEqual(['Sidebar', '+ New sheet']);
    expect(bar).toHaveTextContent(/^SheetsAlto sax \(E♭\)/);
    expect(screen.getAllByRole('button', { name: /sidebar/i })).toEqual([within(bar).getByRole('button', { name: 'Sidebar' })]);
    expect(within(yourSheets()).getAllByRole('listitem')).toHaveLength(3);
    expect(within(yourSheets()).getAllByRole('link', { name: /^Open Sheet/ }).map(a => a.getAttribute('aria-label'))).toEqual(['Open Sheet 5', 'Open Sheet 4', 'Open Sheet 3']);
    expect(playLinks()[0].getAttribute('href')).toMatch(/^\/sheet\?id=.+&mode=play$/);
  });

  it('4 cards in portrait', async () => {
    touch(820, 1180);
    saveSheets(5);
    await renderStart();
    expect(within(yourSheets()).getAllByRole('listitem')).toHaveLength(4);
  });

  it('the drop line takes a dropped song and opens the New sheet', async () => {
    saveSheets(1);
    await renderStart();
    const line = screen.getByText('Drop a song here, or drag one in from Files in Split View');
    const file = new File(['X:1'], 'song.abc');
    expect(fireEvent.dragOver(line, { dataTransfer: { files: [file] } })).toBe(false);
    expect(fireEvent.drop(line, { dataTransfer: { files: [file] } })).toBe(false);
    expect(screen.getByRole('button', { name: '+ New sheet' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('with no sheet yet: Import a song and Try a sample, no cards', async () => {
    await renderStart();
    expect(screen.queryByRole('region', { name: 'Your sheets' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Import a song' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try a sample' })).toBeInTheDocument();
  });

  it('the missing-sheet alert shows above Your sheets', async () => {
    saveSheets(1);
    render(<MemoryRouter initialEntries={[{ pathname: '/', state: { missingSheet: true } }]}><Start /></MemoryRouter>);
    await act(async () => { await touchStartModule.load(); });
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('That sheet is no longer saved in this browser.');
    expect(alert.compareDocumentPosition(yourSheets()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
