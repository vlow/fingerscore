import { describe, expect, it } from 'vitest';
import { summaryOf } from './fingeringsParts';

const base = { by: 'read', system: 'baroque', shape: 'straight' } as const;

describe('summaryOf', () => {
  it('names the sound and the recorder system when they apply', () => {
    expect(summaryOf({ ...base, by: 'sound', system: 'german' }, 'rs', 'rec', true)).toBe('It sounds · German fingering');
  });
  it('names the soprano saxophone shape', () => {
    expect(summaryOf({ ...base, shape: 'curved' }, 'ssax', 'sax', true)).toBe('You read · Curved');
  });
  it('leaves out note naming on a non-transposing instrument', () => {
    expect(summaryOf({ ...base, by: 'sound' }, 'cl', 'cl', false)).toBe('You read');
  });
  it('names only the recorder system on a non-transposing recorder', () => {
    expect(summaryOf(base, 'rs', 'rec', false)).toBe('Baroque');
  });
});
