import { readFileSync } from 'node:fs';
import { parseFile } from '../import';
import { usableTracks } from '../import/melody';
import { TUNES } from './tunes';

const SUBTITLES: Record<string, string> = {
  'Auld Lang Syne': 'Scottish traditional', Greensleeves: 'English traditional', 'Amazing Grace': 'American traditional',
  'When the Saints': 'American spiritual', 'Ode to Joy': 'Ludwig van Beethoven',
};

describe('tunes', () => {
  it.each(TUNES)('$title imports as one melody with its title and subtitle', async t => {
    const song = await parseFile(new File([readFileSync(`public/demo/${t.file}`)], t.file));
    expect(usableTracks(song)).toHaveLength(1);
    expect(song.title).toMatch(t.title);
    expect(song.subtitle).toBe(SUBTITLES[t.title]);
    expect(t.incipit).toHaveLength(6);
  });
});
