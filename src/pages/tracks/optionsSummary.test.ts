import { optionsSummary } from './optionsSummary';

it('names the lyrics source and says when there are no chord symbols', () => {
  expect(optionsSummary({ lyricsFrom: 'Melody', chordsFrom: null, keep: null })).toBe('Lyrics from Melody · no chord symbols');
});

it('names the part the chord symbols are detected from, or the file', () => {
  expect(optionsSummary({ lyricsFrom: 'Melody', chordsFrom: { part: 'Chords' }, keep: null })).toBe('Lyrics from Melody · chords from Chords');
  expect(optionsSummary({ lyricsFrom: null, chordsFrom: 'file', keep: null })).toBe('No lyrics · chord symbols from the file');
});

it('says which note of a chord is kept when the picked part has chords', () => {
  expect(optionsSummary({ lyricsFrom: 'Melody', chordsFrom: null, keep: 'top' })).toBe('Lyrics from Melody · no chord symbols · top note');
  expect(optionsSummary({ lyricsFrom: null, chordsFrom: null, keep: 'bottom' })).toBe('No lyrics · no chord symbols · bottom note');
});
