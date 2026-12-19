import { readFileSync } from 'node:fs';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { writeMidi, type MidiEvent } from 'midi-file';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { sampleDoc } from '../../domain/fixture';
import { serializeFile, serializeLibrary } from '../../domain/persistence';
import { DEFAULT_PREFS } from '../../domain/transpose';
import TabletFrame from '../../shell/frame/TabletFrame';
import { FULL_MESSAGE, listEntries, saveEntry } from '../../state/library';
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

let where = '';
function Probe() {
  const loc = useLocation();
  where = loc.pathname + loc.search;
  return null;
}

async function renderStart({ frame = false } = {}) {
  const page = <><Start /><Probe /></>;
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes><Route path="*" element={frame ? <TabletFrame>{page}</TabletFrame> : page} /></Routes>
    </MemoryRouter>,
  );
  // The touch layout is a chunk of its own: wait until it has arrived.
  await act(async () => { await touchStartModule.load(); });
}

const yourSheets = () => screen.getByRole('region', { name: 'Your sheets' });
const sheetLinks = () => within(yourSheets()).getAllByRole('link').filter(a => /^\/sheet\?id=[^&]+$/.test(a.getAttribute('href')!));
/** A MIDI file with one part: four quarter notes. */
function oneMidi() {
  const notes = [60, 62, 64, 65].flatMap(n => [
    { deltaTime: 0, type: 'noteOn', channel: 0, noteNumber: n, velocity: 80 },
    { deltaTime: 480, type: 'noteOff', channel: 0, noteNumber: n, velocity: 0 },
  ]);
  const bytes = new Uint8Array(writeMidi({
    header: { format: 1, numTracks: 1, ticksPerBeat: 480 },
    tracks: [[...notes, { deltaTime: 0, meta: true, type: 'endOfTrack' }] as MidiEvent[]],
  }));
  return new File([bytes], 'scale.mid');
}

const playLinks = () => within(yourSheets()).getAllByRole('link', { name: /^Play mode: / });

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  // The visitor has entered the app: "/" is the Sheets home, not the landing page.
  localStorage.setItem('fingerscore.entered', '1');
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
    // A card's name is what it shows, the title and the line under it.
    expect(within(tunes).getAllByRole('button').map(b => b.textContent)).toEqual([
      'Auld Lang Syne Scottish · 4/4', 'Greensleeves English · 6/8', 'Amazing Grace American · 3/4', 'When the Saints American · 4/4', 'Ode to Joy Beethoven · 4/4',
    ]);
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
    await user.click(screen.getByRole('button', { name: /^Ode to Joy/ }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Ode_to_Joy.abc');
    expect(alert.compareDocumentPosition(screen.getByRole('group', { name: 'Start with a tune' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('New sheet opens a dialog: Choose from Files, a saved sheet or library, the rights line, Sample songs, Key', async () => {
    saveSheets(1);
    await renderStart();
    await user.click(screen.getByRole('button', { name: '+ New sheet' }));
    const dialog = screen.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ });
    const songs = within(dialog).getByLabelText('Choose from Files');
    expect(songs).toHaveAttribute('type', 'file');
    expect(songs.getAttribute('accept')).toMatch(/\.mid/);
    expect(songs.getAttribute('accept')).not.toMatch(/\.json/);
    expect(within(dialog).getByLabelText('Open a saved sheet or library')).toHaveAttribute('accept', '.json');
    expect(within(dialog).getByText('Nothing is uploaded. Only import songs you have the rights to.')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Terms of Use' })).toHaveAttribute('href', '/terms');
    const samples = within(dialog).getByRole('group', { name: 'Sample songs' });
    expect(within(samples).getAllByRole('button')).toHaveLength(5);
    const key = within(dialog).getByRole('group', { name: 'Key' });
    const few = within(key).getByRole('checkbox', { name: 'Few ♯ and ♭' });
    expect(within(key).getByRole('checkbox', { name: 'Easy register' })).toBeInTheDocument();
    const before = useApp.getState().prefs.fewAccidentals;
    await user.click(few);
    expect(useApp.getState().prefs.fewAccidentals).toBe(!before);
  });

  it('the New sheet header: Cancel closes it and is its only button; no Done', async () => {
    saveSheets(1);
    await renderStart();
    await user.click(screen.getByRole('button', { name: '+ New sheet' }));
    const dialog = screen.getByRole('dialog', { name: 'New sheet' });
    expect(within(dialog).queryByRole('button', { name: 'Done' })).toBeNull();
    expect(within(dialog).queryByRole('button', { name: /^Make/ })).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a song with one part, chosen from Files, opens as a sheet', async () => {
    await renderStart();
    await user.click(screen.getByRole('button', { name: 'Import a song' }));
    await user.upload(screen.getByLabelText('Choose from Files'), oneMidi());
    await waitFor(() => expect(where).toBe('/sheet'));
    expect(useApp.getState().doc?.inst).toBe('asax');
  });

  it('a song with several parts shows Choose a part in the New sheet; Back returns to the list; Make the sheet opens it', async () => {
    await renderStart();
    await user.click(screen.getByRole('button', { name: 'Import a song' }));
    await user.upload(screen.getByLabelText('Choose from Files'), new File([readFileSync('public/demo/Auld_Lang_Syne.mid')], 'Auld_Lang_Syne.mid'));
    const dialog = screen.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ });
    // Choose a part replaces the list: focus moves to its heading; Back returns it to the first file row.
    expect(await within(dialog).findByRole('heading', { name: 'Choose a part' })).toHaveFocus();
    expect(await within(dialog).findAllByRole('img', { name: /^Piano roll of / })).toHaveLength(4);
    expect(within(dialog).queryByText('Choose from Files')).toBeNull();
    // The header: ‹ Back on the left, Make on the right, no Cancel and no Make button at the bottom.
    expect(dialog).toHaveAccessibleName('Choose a part');
    expect(within(dialog).getByRole('button', { name: 'Make the sheet from Melody' })).toHaveTextContent(/^Make$/);
    expect(within(dialog).queryByRole('button', { name: 'Cancel' })).toBeNull();
    expect(within(dialog).getAllByRole('button', { name: /^Make/ })).toHaveLength(1);

    await user.click(within(dialog).getByRole('button', { name: '‹ Back' }));
    expect(within(dialog).getByLabelText('Choose from Files')).toHaveFocus();
    expect(within(dialog).queryByRole('heading', { name: 'Choose a part' })).toBeNull();

    await user.upload(screen.getByLabelText('Choose from Files'), new File([readFileSync('public/demo/Auld_Lang_Syne.mid')], 'Auld_Lang_Syne.mid'));
    await user.click(await within(dialog).findByRole('button', { name: 'Make the sheet from Melody' }));
    expect(where).toBe('/sheet');
    expect(useApp.getState().doc?.source.track).toBe('Melody');
  });

  it('Try a sample opens the New sheet and reads the sample there: Choose a part with its 4 parts; Make the sheet opens it', async () => {
    const bytes = readFileSync('public/demo/Auld_Lang_Syne.mid');
    const fetch = vi.fn(async () => ({ ok: true, arrayBuffer: async () => bytes }));
    vi.stubGlobal('fetch', fetch);
    await renderStart();
    const sample = screen.getByRole('button', { name: 'Try a sample' });
    await user.click(sample);
    expect(sample).toHaveAttribute('aria-expanded', 'true');
    const dialog = screen.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ });
    await within(dialog).findByRole('heading', { name: 'Choose a part' });
    expect(fetch).toHaveBeenCalledWith('/demo/Auld_Lang_Syne.mid');
    expect(await within(dialog).findAllByRole('img', { name: /^Piano roll of / })).toHaveLength(4);
    expect(where).toBe('/');
    await user.click(within(dialog).getByRole('button', { name: 'Make the sheet from Melody' }));
    expect(where).toBe('/sheet');
    expect(useApp.getState().doc?.source.track).toBe('Melody');
  });

  it('a sample that fails to load shows its error inside the New sheet', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, statusText: 'Not Found' })));
    await renderStart();
    await user.click(screen.getByRole('button', { name: 'Try a sample' }));
    const dialog = screen.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ });
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Auld_Lang_Syne.mid');
    expect(within(dialog).queryByRole('status')).toBeNull();
    expect(where).toBe('/');
  });

  it('an error shows once: inside the open New sheet, on the page once the sheet is closed', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, statusText: 'Not Found' })));
    await renderStart();
    await user.click(screen.getByRole('button', { name: 'Try a sample' }));
    const dialog = screen.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ });
    await within(dialog).findByRole('alert');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Auld_Lang_Syne.mid');
  });

  it('closing the New sheet while the sample loads drops it, though it has one part', async () => {
    let arrive = () => {};
    const bytes = await oneMidi().arrayBuffer();
    vi.stubGlobal('fetch', vi.fn(() => new Promise(r => { arrive = () => r({ ok: true, arrayBuffer: async () => bytes }); })));
    await renderStart();
    await user.click(screen.getByRole('button', { name: 'Try a sample' }));
    await user.click(within(screen.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ })).getByRole('button', { name: 'Cancel' }));
    await act(async () => { arrive(); await new Promise(r => setTimeout(r, 20)); });
    expect(where).toBe('/');
    expect(useApp.getState().song).toBeNull();
    expect(useApp.getState().doc).toBeNull();
  });

  it('a sample song in the New sheet reads like a file: "Reading…", and a second tap waits for it', async () => {
    saveSheets(1);
    let arrive = () => {};
    const bytes = await oneMidi().arrayBuffer();
    const fetch = vi.fn(() => new Promise(r => { arrive = () => r({ ok: true, arrayBuffer: async () => bytes }); }));
    vi.stubGlobal('fetch', fetch);
    await renderStart();
    await user.click(screen.getByRole('button', { name: '+ New sheet' }));
    const dialog = screen.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ });
    const tune = within(dialog).getByRole('button', { name: /^Greensleeves/ });
    await user.click(tune);
    expect(within(dialog).getByRole('status')).toHaveTextContent('Reading Greensleeves…');
    await user.click(tune);
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(async () => { arrive(); });
    await waitFor(() => expect(where).toBe('/sheet'));
  });

  it('a saved sheet that cannot be stored opens unsaved, with today\'s message in the dialog', async () => {
    await renderStart();
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k === 'fingerscore.library.v1') throw new DOMException('full', 'QuotaExceededError');
      setItem.call(this, k, v);
    });
    await user.click(screen.getByRole('button', { name: 'Import a song' }));
    const dialog = screen.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ });
    const file = new File([serializeFile({ ...sampleDoc('fl'), title: 'Too much' })], 'too-much.fingerscore.json', { type: 'application/json' });
    await user.upload(within(dialog).getByLabelText('Open a saved sheet or library'), file);
    expect(await within(dialog).findByText('✓ "Too much" opened — it could not be saved in this browser.')).toBeInTheDocument();
    expect(within(dialog).getByRole('alert')).toHaveTextContent(FULL_MESSAGE);
    expect(within(dialog).getByRole('link', { name: 'Open sheet →' })).toHaveAttribute('href', '/sheet');
    expect(useApp.getState().doc?.title).toBe('Too much');
    expect(useApp.getState().libraryId).toBeNull();
  });

  it('a file that cannot be read shows its error inside the dialog', async () => {
    await renderStart();
    await user.click(screen.getByRole('button', { name: 'Import a song' }));
    const dialog = screen.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ });
    await user.upload(within(dialog).getByLabelText('Open a saved sheet or library'), new File(['{"name":"x"}'], 'foreign.json', { type: 'application/json' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('"foreign.json" isn\'t a fingerscore sheet.');
    expect(where).toBe('/');
    expect(listEntries()).toEqual([]);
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

  it('a library dropped on the drop line is read at once: its sheets are added, Show all opens (review focus 3)', async () => {
    saveSheets(1);
    await renderStart();
    const text = serializeLibrary([1, 2].map(n => ({ title: `L${n}`, inst: '', key: '', fam: '', savedAt: `2026-11-2${n}T10:00:00.000Z`, doc: { ...sampleDoc('fl'), title: `L${n}` } })));
    const file = new File([text], 'fingerscore-library.json', { type: 'application/json' });
    fireEvent.drop(screen.getByText('Drop a song here, or drag one in from Files in Split View'), { dataTransfer: { files: [file] } });
    expect(within(screen.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ })).getByRole('status')).toHaveTextContent('Reading fingerscore-library.json…');
    await waitFor(() => expect(where).toBe('/?view=all'));
    // Show all is a chunk of its own: wait until it has arrived.
    await screen.findByRole('heading', { level: 1, name: 'Your sheets' });
    expect(screen.queryByRole('dialog', { name: /^(New sheet|Choose a part)$/ })).toBeNull();
    expect(listEntries().map(e => e.title)).toEqual(['Sheet 1', 'L2', 'L1']);
    expect(yourSheets()).toHaveTextContent('L2');
    // Show all says what the import added.
    expect(within(yourSheets()).getByText('✓ 2 sheets added to your sheets')).toBeInTheDocument();
  });

  it('a second drop while a file is read is ignored: the library is added once', async () => {
    await renderStart();
    const text = serializeLibrary([1, 2].map(n => ({ title: `L${n}`, inst: '', key: '', fam: '', savedAt: `2026-11-2${n}T10:00:00.000Z`, doc: { ...sampleDoc('fl'), title: `L${n}` } })));
    const line = screen.getByText('Drop a song here, or drag one in from Files in Split View');
    fireEvent.drop(line, { dataTransfer: { files: [new File([text], 'a.json', { type: 'application/json' })] } });
    fireEvent.drop(line, { dataTransfer: { files: [new File([text], 'b.json', { type: 'application/json' })] } });
    await waitFor(() => expect(where).toBe('/?view=all'));
    expect(listEntries()).toHaveLength(2);
  });

  it('closing the New sheet during a read drops its result', async () => {
    saveSheets(1);
    await renderStart();
    const text = serializeLibrary([1].map(n => ({ title: `L${n}`, inst: '', key: '', fam: '', savedAt: `2026-11-2${n}T10:00:00.000Z`, doc: { ...sampleDoc('fl'), title: `L${n}` } })));
    fireEvent.drop(screen.getByText('Drop a song here, or drag one in from Files in Split View'), { dataTransfer: { files: [new File([text], 'a.json', { type: 'application/json' })] } });
    fireEvent.click(within(screen.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ })).getByRole('button', { name: 'Cancel' }));
    await act(async () => { await new Promise(r => setTimeout(r, 20)); });
    expect(where).toBe('/');
    await user.click(screen.getByRole('button', { name: '+ New sheet' }));
    expect(within(screen.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ })).queryByRole('status')).toBeNull();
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
