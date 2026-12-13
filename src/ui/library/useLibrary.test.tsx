import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { sampleDoc } from '../../domain/fixture';
import { saveEntry } from '../../state/library';
import { useLibrary } from './useLibrary';

beforeEach(() => localStorage.clear());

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

  it('remove then undo puts the sheet back', () => {
    const [first] = seed();
    const { result } = strip();
    act(() => result.current.remove(first));
    expect(result.current.shown).toHaveLength(2);
    expect(result.current.undo).not.toBeNull();
    act(() => result.current.undo?.());
    expect(result.current.shown).toHaveLength(3);
    expect(result.current.undo).toBeNull();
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
});
