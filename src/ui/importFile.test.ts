import { readFileSync } from 'node:fs';
import { sampleDoc } from '../domain/fixture';
import { serializeFile, serializeLibrary } from '../domain/persistence';
import { BLOCKED_MESSAGE, listEntries } from '../state/library';
import { ACCEPT_SHEETS, ACCEPT_SONGS, readImportFile } from './importFile';

beforeEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

const midi = () => new File([readFileSync('public/demo/Auld_Lang_Syne.mid')], 'song.mid');
const librarySheet = (title: string) => ({ title, inst: 'asax', key: 'C', fam: 'sax', savedAt: '2026-01-01T00:00:00.000Z', doc: { ...sampleDoc('asax'), title } });

describe('readImportFile', () => {
  it('reads a song file', async () => {
    expect(await readImportFile(midi())).toMatchObject({ kind: 'song', song: { format: 'MIDI' } });
  });

  it('adds a saved sheet to the library', async () => {
    const outcome = await readImportFile(new File([serializeFile(sampleDoc('asax'))], 'sheet.json'));
    expect(outcome.kind).toBe('sheet');
    expect(listEntries()).toHaveLength(1);
  });

  it('adds the sheets of a library export and says how many', async () => {
    const file = new File([serializeLibrary([librarySheet('A'), librarySheet('B')])], 'library.json');
    expect(await readImportFile(file)).toEqual({ kind: 'library', message: '2 sheets added to your sheets' });
    expect(listEntries()).toHaveLength(2);
  });

  it('reports a .json file that is no sheet', async () => {
    expect(await readImportFile(new File(['{"a":1}'], 'x.json'))).toMatchObject({ kind: 'error' });
  });

  it('reports a song file that cannot be read', async () => {
    expect(await readImportFile(new File(['x'], 'x.mid'))).toMatchObject({ kind: 'error' });
  });

  it('hands back a sheet that storage could not take', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('quota'); });
    const outcome = await readImportFile(new File([serializeFile(sampleDoc('asax'))], 'sheet.json'));
    expect(outcome).toMatchObject({ kind: 'unsaved', title: expect.any(String), message: BLOCKED_MESSAGE });
    expect(listEntries()).toHaveLength(0);
  });
});

describe('accept lists', () => {
  it('split the song extensions from .json', () => {
    expect(ACCEPT_SHEETS).toBe('.json');
    expect(ACCEPT_SONGS).toContain('.mid');
    expect(ACCEPT_SONGS).not.toContain('.json');
  });
});
