/** The audio session's kind, where the browser lets a page choose it (Safari on iOS 17 and later). */
interface AudioSession { type: string }

/**
 * A new AudioContext for music. iOS treats a page's sound as "ambient" by default, so the phone's silent mode mutes it,
 * however loud the volume; a music app plays on. Asking for the "playback" session first makes fingerscore's music
 * play like a music app's. Browsers without an audio session (all but Safari) need nothing.
 */
export function musicContext(): AudioContext {
  const session = (navigator as Navigator & { audioSession?: AudioSession }).audioSession;
  if (session && session.type !== 'playback') session.type = 'playback';
  return new AudioContext();
}
