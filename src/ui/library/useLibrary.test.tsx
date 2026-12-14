import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sampleDoc } from '../../domain/fixture';
import { serializeFile, serializeLibrary } from '../../domain/persistence';
import { showToast } from '../../shell/Toast';
import { saveEntry } from '../../state/library';
import { useLibrary } from './useLibrary';

vi.mock('../../shell/Toast', () => ({ showToast: vi.fn() }));

beforeEach(() => {
  localStorage.clear();
  vi.mocked(showToast).mockClear();
});

/** Taps Undo on the last toast. */
function undoToast() {
  const toast = vi.mocked(showToast).mock.lastCall?.[0];
  if (!toast?.action) throw new Error('no toast with Undo');
  toast.action.run();
}

function seed() {
  const ids = [
    ['asax', 'Auld Lang Syne', '2026-11-22T10:00:00Z'],
    ['cl', 'Blue Bossa', '2026-11-22T11:00:00Z'],
    ['fl', 'Carolan', '2026-11-22T12:00:00Z'],
  ].map(([id, title, at]) => {
    const saved = saveEntry({ ...sampleDoc(id as 'asax'), title }, null, new Date(at));
    if (!saved.ok) throw new Error(saved.message);
    return saved.entry.id;
  });
  return ids;
}

const strip = () => renderHook(() => useLibrary({ version: 0, view: 'strip' }));
const all = () => renderHook(() => useLibrary({ version: 0, view: 'all' }));

describe('useLibrary', () => {
  it('the strip shows the newest sheets, at most four', () => {
    seed();
    const { result } = strip();
    expect(result.current.entries).toHaveLength(3);
    expect(result.current.shown.map(e => e.title)).toEqual(['Carolan', 'Blue Bossa', 'Auld Lang Syne']);
  });

  it('a search filters the library view', () => {
    seed();
    const { result } = all();
    act(() => result.current.setQuery('auld'));
    expect(result.current.shown.map(e => e.title)).toEqual(['Auld Lang Syne']);
    expect(result.current.entries).toHaveLength(3);
  });

  it('remove, then Undo on the toast, puts the sheet back', () => {
    const [first] = seed();
    const { result } = strip();
    act(() => result.current.remove(first));
    expect(result.current.shown).toHaveLength(2);
    act(() => undoToast());
    expect(result.current.shown).toHaveLength(3);
  });

  it('deleting the last sheet of a family drops the filter', () => {
    const [first] = seed();
    const { result } = all();
    const fam = result.current.entries.find(e => e.id === first)!.fam;
    act(() => result.current.setFam(fam));
    expect(result.current.fam).toBe(fam);
    act(() => result.current.remove(first));
    expect(result.current.fam).toBeNull();
    expect(result.current.families.some(c => c.fam === fam)).toBe(false);
  });

  it('asks before it deletes and keeps on request', () => {
    const [first] = seed();
    const { result } = strip();
    act(() => result.current.ask(first));
    expect(result.current.confirmId).toBe(first);
    act(() => result.current.keep());
    expect(result.current.confirmId).toBeNull();
    expect(result.current.shown).toHaveLength(3);
  });

  it('importing a library adds its sheets and notes how many', async () => {
    seed();
    const { result } = all();
    const text = serializeLibrary([1, 2].map(n => ({ title: `L${n}`, inst: '', key: '', fam: '', savedAt: `2026-11-2${n}T10:00:00.000Z`, doc: { ...sampleDoc('fl'), title: `L${n}` } })));
    await act(() => result.current.importSheets(new File([text], 'lib.json', { type: 'application/json' })));
    expect(result.current.note).toBe('2 sheets added to your sheets');
    expect(result.current.error).toBeNull();
    expect(result.current.entries).toHaveLength(5);
  });

  it('importing one sheet notes its title', async () => {
    const { result } = all();
    const file = new File([serializeFile({ ...sampleDoc('fl'), title: 'Solo' })], 'solo.fingerscore.json', { type: 'application/json' });
    await act(() => result.current.importSheets(file));
    expect(result.current.note).toBe('"Solo" added to your sheets');
    expect(result.current.entries.map(e => e.title)).toEqual(['Solo']);
  });

  it('a file that is not a fingerscore export is an error, and clears the last note', async () => {
    const { result } = all();
    const file = new File([serializeFile({ ...sampleDoc('fl'), title: 'Solo' })], 'solo.fingerscore.json', { type: 'application/json' });
    await act(() => result.current.importSheets(file));
    await act(() => result.current.importSheets(new File(['{"name":"x"}'], 'foreign.json', { type: 'application/json' })));
    expect(result.current.note).toBe('');
    expect(result.current.error).toMatch(/foreign\.json/);
    expect(result.current.entries).toHaveLength(1);
  });

  it('Undo of a sheet the strip no longer has room for says beyondStrip', () => {
    const ids = seed();
    saveEntry({ ...sampleDoc('fl'), title: 'Dear Old Stockholm' }, null, new Date('2026-11-22T13:00:00Z'));
    const onRestored = vi.fn();
    const { result } = renderHook(() => useLibrary({ version: 0, view: 'strip', onRestored }));
    // The oldest of four goes; a newer sheet comes in; Undo puts the old one fifth.
    act(() => result.current.remove(ids[0]));
    saveEntry({ ...sampleDoc('fl'), title: 'Equinox' }, null, new Date('2026-11-22T14:00:00Z'));
    act(() => undoToast());
    expect(onRestored).toHaveBeenCalledWith(expect.objectContaining({ id: ids[0] }), true);
  });

  it('Undo of a sheet the strip shows is not beyondStrip', () => {
    const [first] = seed();
    const onRestored = vi.fn();
    const { result } = renderHook(() => useLibrary({ version: 0, view: 'strip', onRestored }));
    act(() => result.current.remove(first));
    act(() => undoToast());
    expect(onRestored).toHaveBeenCalledWith(expect.objectContaining({ id: first }), false);
  });

  it('in the library view, Undo is never beyondStrip; a search that hides the sheet is cleared', () => {
    const [first] = seed();
    const onRestored = vi.fn();
    const { result } = renderHook(() => useLibrary({ version: 0, view: 'all', onRestored }));
    act(() => result.current.remove(first));
    act(() => result.current.setQuery('carolan'));
    act(() => undoToast());
    expect(onRestored).toHaveBeenCalledWith(expect.objectContaining({ id: first }), false);
    expect(result.current.query).toBe('');
    expect(result.current.shown).toHaveLength(3);
  });
});
