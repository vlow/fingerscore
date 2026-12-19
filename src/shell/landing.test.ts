import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Landing = typeof import('./landing');
type Library = typeof import('../state/library');

async function load(): Promise<{ landing: Landing; library: Library }> {
  vi.resetModules();
  return { landing: await import('./landing'), library: await import('../state/library') };
}

describe('landingWanted', () => {
  beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

  it('is true with empty storage and false after markEntered', async () => {
    const { landing } = await load();
    expect(landing.landingWanted()).toBe(true);
    landing.markEntered();
    expect(landing.landingWanted()).toBe(false);
    expect(localStorage.getItem('fingerscore.entered')).toBe('1');
  });

  it('revisitLanding shows it again after entering, with sheets saved, until the visitor enters once more', async () => {
    const { landing } = await load();
    localStorage.setItem('fingerscore.library.v1', JSON.stringify([{ id: 'a' }]));
    landing.markEntered();
    landing.revisitLanding();
    expect(landing.landingWanted()).toBe(true);
    landing.enterFromLanding();
    expect(landing.landingWanted()).toBe(false);
  });

  it('is false when the library holds an entry', async () => {
    const { landing } = await load();
    localStorage.setItem('fingerscore.library.v1', JSON.stringify([{ id: 'a' }]));
    expect(landing.landingWanted()).toBe(false);
  });

  it('stays true for an empty or corrupt library', async () => {
    const { landing } = await load();
    localStorage.setItem('fingerscore.library.v1', '[]');
    expect(landing.landingWanted()).toBe(true);
    localStorage.setItem('fingerscore.library.v1', '{oops');
    expect(landing.landingWanted()).toBe(true);
  });

  it('saving a sheet sets the flag, which survives deleting every sheet', async () => {
    const { landing, library } = await load();
    const { sampleDoc: newDoc } = await import('../domain/fixture');
    const saved = library.saveEntry(newDoc(), null);
    expect(saved.ok).toBe(true);
    expect(landing.landingWanted()).toBe(false);
    if (saved.ok) library.deleteEntry(saved.entry.id);
    expect(library.listEntries()).toEqual([]);
    expect(landing.landingWanted()).toBe(false);
  });

  it('a failed save does not set the flag', async () => {
    const { landing, library } = await load();
    const { sampleDoc: newDoc } = await import('../domain/fixture');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(library.saveEntry(newDoc(), null).ok).toBe(false);
    vi.restoreAllMocks();
    expect(landing.landingWanted()).toBe(true);
  });

  it('a successful addSheets sets the flag, a failed one does not', async () => {
    const { landing, library } = await load();
    const { sampleDoc } = await import('../domain/fixture');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(library.addSheets([{ doc: sampleDoc(), savedAt: null }]).ok).toBe(false);
    vi.restoreAllMocks();
    expect(landing.landingWanted()).toBe(true);
    expect(library.addSheets([{ doc: sampleDoc(), savedAt: null }]).ok).toBe(true);
    expect(landing.landingWanted()).toBe(false);
  });

  it('markEntered holds for the session when storage is blocked', async () => {
    const { landing } = await load();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    landing.markEntered();
    expect(landing.landingWanted()).toBe(false);
  });

  it('useLanding re-renders on enter()', async () => {
    const { landing } = await load();
    const { result } = renderHook(() => landing.useLanding());
    expect(result.current.landing).toBe(true);
    act(() => result.current.enter());
    expect(result.current.landing).toBe(false);
  });
});

describe('takeArrival', () => {
  beforeEach(() => { localStorage.clear(); });

  it('is true once after enterFromLanding, false otherwise', async () => {
    const { landing } = await load();
    expect(landing.takeArrival()).toBe(false);
    landing.markEntered();
    expect(landing.takeArrival()).toBe(false);
    landing.enterFromLanding();
    expect(landing.landingWanted()).toBe(false);
    expect(landing.takeArrival()).toBe(true);
    expect(landing.takeArrival()).toBe(false);
  });
});
