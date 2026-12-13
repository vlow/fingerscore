import { afterEach, describe, expect, it, vi } from 'vitest';
import { musicContext } from './context';

class FakeContext { }

afterEach(() => {
  vi.unstubAllGlobals();
  delete (navigator as Navigator & { audioSession?: unknown }).audioSession;
});

describe('musicContext', () => {
  it('asks for the playback session, so the phone\'s silent mode does not mute the music', () => {
    vi.stubGlobal('AudioContext', FakeContext);
    const session = { type: 'auto' };
    Object.defineProperty(navigator, 'audioSession', { value: session, configurable: true });
    expect(musicContext()).toBeInstanceOf(FakeContext);
    expect(session.type).toBe('playback');
  });

  it('needs no audio session where the browser has none', () => {
    vi.stubGlobal('AudioContext', FakeContext);
    expect(musicContext()).toBeInstanceOf(FakeContext);
  });
});
