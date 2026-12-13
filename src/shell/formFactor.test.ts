import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formFactorOf, isTouchLayout, useFormFactor, type FormFactor } from './formFactor';

describe('formFactorOf', () => {
  it.each([
    [390, 844, true, 'phone'], [767, 900, false, 'phone'],
    [844, 390, true, 'phone'], // iPhone sideways
    [768, 1024, true, 'tabletPortrait'], [1023, 1180, true, 'tabletPortrait'], [768, 900, false, 'desktop'],
    [1024, 768, true, 'tabletLandscape'], [1180, 820, true, 'tabletLandscape'], [1024, 400, false, 'desktop'],
  ] as const)('%i × %i, coarse %s → %s', (w, h, c, f) => expect(formFactorOf(w, h, c)).toBe(f));
});

describe('isTouchLayout', () => {
  it.each([
    ['phone', true], ['tabletPortrait', true], ['tabletLandscape', true], ['desktop', false],
  ] as const)('%s → %s', (f: FormFactor, touch: boolean) => expect(isTouchLayout(f)).toBe(touch));
});

type Listener = () => void;

/** Stubs matchMedia: `matches` maps a query to its answer; the coarse query keeps change listeners. */
function stubMedia(matches: Record<string, boolean>) {
  const coarse = new Set<Listener>();
  vi.stubGlobal('matchMedia', vi.fn((q: string) => ({
    matches: matches[q] ?? false,
    addEventListener: (_: string, f: Listener) => { if (q === '(pointer: coarse)') coarse.add(f); },
    removeEventListener: (_: string, f: Listener) => { coarse.delete(f); },
  })));
  return coarse;
}

function setViewport(width: number, height: number) {
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', height);
}

afterEach(() => vi.unstubAllGlobals());

describe('useFormFactor', () => {
  it('reads matchMedia before the first render and follows a change', () => {
    stubMedia({ '(pointer: coarse)': true });
    setViewport(390, 844);
    const seen: FormFactor[] = [];
    const { result } = renderHook(() => { const f = useFormFactor(); seen.push(f); return f; });
    expect(seen[0]).toBe('phone');
    expect(result.current).toBe('phone');
    act(() => { setViewport(1100, 800); window.dispatchEvent(new Event('resize')); });
    expect(result.current).toBe('tabletLandscape');
  });

  it('follows a change of the primary pointer', () => {
    const media = { '(pointer: coarse)': false };
    const listeners = stubMedia(media);
    setViewport(900, 1000);
    const { result } = renderHook(() => useFormFactor());
    expect(result.current).toBe('desktop');
    media['(pointer: coarse)'] = true;
    stubMedia(media);
    act(() => listeners.forEach(f => f()));
    expect(result.current).toBe('tabletPortrait');
  });

  it('keeps tablet when coarse and any-pointer: fine are both true (iPad with trackpad)', () => {
    stubMedia({ '(pointer: coarse)': true, '(any-pointer: fine)': true });
    setViewport(1180, 820);
    expect(renderHook(() => useFormFactor()).result.current).toBe('tabletLandscape');
  });

  it('reads the window once for many renders, and again after a change', () => {
    stubMedia({ '(pointer: coarse)': true });
    let reads = 0;
    let width = 390;
    Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => { reads++; return width; } });
    vi.stubGlobal('innerHeight', 844);
    try {
      const { result, rerender } = renderHook(() => [useFormFactor(), useFormFactor(), useFormFactor()]);
      for (let i = 0; i < 5; i++) rerender();
      expect(result.current).toEqual(['phone', 'phone', 'phone']);
      expect(reads).toBe(1);
      act(() => { width = 1100; window.dispatchEvent(new Event('resize')); });
      expect(result.current).toEqual(['tabletLandscape', 'tabletLandscape', 'tabletLandscape']);
      expect(reads).toBe(2);
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1024 });
    }
  });

  it('is desktop without matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);
    setViewport(1180, 820);
    expect(renderHook(() => useFormFactor()).result.current).toBe('desktop');
  });
});
