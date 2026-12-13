import { beforeEach, describe, expect, it } from 'vitest';
import { defaultZoom, readHideTouchCard, readStoredZoom, writePlayModePrefs } from './playModePrefs';

const KEY = 'fingerscore.playmode';

describe('Play mode preferences', () => {
  beforeEach(() => window.localStorage.clear());

  it('opens at 75 % on a phone, 100 % on a tablet and 125 % on the desktop', () => {
    expect(defaultZoom('phone')).toBe(75);
    expect(defaultZoom('tabletPortrait')).toBe(100);
    expect(defaultZoom('tabletLandscape')).toBe(100);
    expect(defaultZoom('desktop')).toBe(125);
  });

  it('reads a stored zoom, and null for nothing or a value it cannot use', () => {
    expect(readStoredZoom()).toBeNull();
    writePlayModePrefs({ zoom: 150 });
    expect(readStoredZoom()).toBe(150);
    for (const bad of ['x', 300, 40, null]) {
      window.localStorage.setItem(KEY, JSON.stringify({ zoom: bad }));
      expect(readStoredZoom()).toBeNull();
    }
  });

  it('remembers the touch card turned off, and each preference keeps the other', () => {
    expect(readHideTouchCard()).toBe(false);
    writePlayModePrefs({ zoom: 150 });
    writePlayModePrefs({ hideTouchCard: true });
    expect(readHideTouchCard()).toBe(true);
    expect(readStoredZoom()).toBe(150);
    writePlayModePrefs({ zoom: 100 });
    expect(readHideTouchCard()).toBe(true);
    writePlayModePrefs({ hideTouchCard: false });
    expect(readHideTouchCard()).toBe(false);
    expect(readStoredZoom()).toBe(100);
  });
});
