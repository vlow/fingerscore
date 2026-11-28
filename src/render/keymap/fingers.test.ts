import { fingerTag, handAndFinger } from './fingers';

it('reads hand and finger from a key label', () => {
  expect(handAndFinger('right index, side')).toEqual({ hand: 'right', finger: 'index' });
  expect(handAndFinger('left little')).toEqual({ hand: 'left', finger: 'pinky' });
  expect(handAndFinger('mouth')).toBeNull();
});

it('names a pressed key\'s finger on its tag as the keys by finger do', () => {
  expect(['left thumb', 'left palm', 'left index', 'left middle', 'left ring', 'left pinky'].map(fingerTag))
    .toEqual(['L thumb', 'L palm', 'L index', 'L middle', 'L ring', 'L pinky']);
  expect(['right index', 'right index, side', 'right little'].map(fingerTag)).toEqual(['R index', 'R side', 'R pinky']);
  expect(fingerTag('mouth')).toBeNull();
});
