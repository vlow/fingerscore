import { describe, expect, it } from 'vitest';
import { summaryOf } from './scalesParts';

describe('summaryOf', () => {
  it('names range, direction and, on a transposing instrument, the sound', () => {
    expect(summaryOf({ range: 'two', direction: 'updown', by: 'sound' }, true)).toBe('2 octaves · up & down · sounds in');
  });
  it('leaves out the key naming when the player reads the key', () => {
    expect(summaryOf({ range: 'one', direction: 'up', by: 'read' }, true)).toBe('1 octave · up');
  });
  it('leaves out the key naming on a non-transposing instrument', () => {
    expect(summaryOf({ range: 'all', direction: 'up', by: 'sound' }, false)).toBe('whole range · up');
  });
});
