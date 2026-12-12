import { fingerTag, handAndFinger } from './fingers';

it('reads hand and finger from a key label', () => {
  expect(handAndFinger('right index, side')).toEqual({ hand: 'right', finger: 'index' });
  expect(handAndFinger('left little')).toEqual({ hand: 'left', finger: 'pinky' });
  expect(handAndFinger('mouth')).toBeNull();
});

it('names a pressed key\'s finger on its tag as the keys by finger do', () => {
  expect(['left thumb', 'left palm', 'left index', 'left middle', 'left ring', 'left pinky'].map(fingerTag))
    .toEqual(['LT', 'L palm', 'L1', 'L2', 'L3', 'L pinky']);
  expect(['right index', 'right middle', 'right ring', 'right index, side', 'right little', 'right thumb'].map(fingerTag))
    .toEqual(['R1', 'R2', 'R3', 'R side', 'R pinky', 'RT']);
  expect(fingerTag('mouth')).toBeNull();
});
