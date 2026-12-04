import { derive, headOf } from './derive';
import { sampleDoc } from './fixture';
import { DEFAULT_PREFS } from './transpose';
import { mkDoc } from '../test/helpers';

describe('derive', () => {
  it('derive: alto sax header and counts', () => {
    const d = derive(sampleDoc('asax'), DEFAULT_PREFS);
    expect(d.headerKeys).toBe('you read G major · sounds B♭ major');
    expect(d.isSuggested).toBe(true); expect(d.counts).toMatchObject({ notes: 41, bad: 0 });
  });
  it('derive: unplayable notes have no chart', () => {
    const doc = { ...sampleDoc('xc'), shift: 0 }; const d = derive(doc, DEFAULT_PREFS);
    expect(d.counts.bad).toBe(8);
    expect(d.events.filter(e => e.state === 'bad').every(e => e.chosen === null)).toBe(true);
  });
  it('derive: minor songs are named minor', () => {
    const d = derive({ ...sampleDoc('fl'), originalTonicPc: 9, originalMode: 'minor', shift: 0 }, DEFAULT_PREFS);
    expect(d.writtenKey).toBe('A minor'); expect(d.sig).toBe(0);
  });
  it('modal songs are named by their mode', () => {
    const d = derive({ ...sampleDoc('xc'), originalTonicPc: 2, originalMode: 'dorian', shift: 2 }, DEFAULT_PREFS);
    expect(d.writtenKey).toBe('E Dorian'); expect(d.sig).toBe(2);
  });
  it('non-transposing header is the written key alone', () => {
    const d = derive(sampleDoc('xc'), DEFAULT_PREFS);
    expect(d.headerKeys).toBe('F major');
    expect(d.originalKey).toBe('D major');
  });
  it('tied continuations carry no accidental, chart or count', () => {
    const doc = mkDoc([{ ev: [[66, 24, { tie: true }], [66, 24]] }]);   // F♯4 tied over, C major
    const d = derive(doc, DEFAULT_PREFS);
    const [a, b] = d.events;
    expect(a.accidental).toBe('sharp'); expect(a.tieTo).toBe(true);
    expect(b.tiedFrom).toBe(true); expect(b.accidental).toBeNull();
    expect(b.options).toEqual([]); expect(b.chosen).toBeNull();
    expect(d.counts.notes).toBe(1);
  });
  it('a valid override wins, an invalid one is ignored', () => {
    const doc = mkDoc([{ ev: [[67, 24], [67, 24]] }]);
    const n = derive(doc, DEFAULT_PREFS).events[0].options.length;
    const d = derive({ ...doc, fingering: { t1: n - 1, t2: 99 } }, DEFAULT_PREFS);
    expect(d.byId.t1.chosen).toBe(n - 1); expect(d.byId.t1.overridden).toBe(true);
    expect(d.byId.t2.chosen).toBe(d.byId.t2.auto); expect(d.byId.t2.overridden).toBe(false);
    expect(d.counts.overridden).toBe(1);
  });
  it('a recorder passage keeps the standard fingering where charts disagree (indices 8 and 25)', () => {
    // Soprano recorder (written = sounding - 12): written 68 = index 8 (G♯), written 85 = index 25 (C♯ third octave).
    const doc = { ...mkDoc([{ ev: [[81, 24], [80, 24], [81, 24], [97, 24], [98, 24], [97, 24]] }]), inst: 'rs' as const };
    const d = derive(doc, DEFAULT_PREFS);
    const g = d.events[1]; const cs = d.events[3];
    expect(g.written).toBe(68); expect(cs.written).toBe(85);
    expect(g.options.length).toBeGreaterThan(1); expect(cs.options.length).toBeGreaterThan(1);
    expect(g.chosen).toBe(0); expect(cs.chosen).toBe(0);
  });
  it('no notes: min and max are 0', () => {
    const d = derive(mkDoc([{ ev: [[0, 48]] }]), DEFAULT_PREFS);
    expect([d.min, d.max, d.counts.notes]).toEqual([0, 0, 0]);
  });
});

describe('headOf', () => {
  const events = derive(mkDoc([{ ev: [[60, 12], [66, 12, { tie: true }], [66, 12, { tie: true }], [66, 12], [70, 12]] }]), DEFAULT_PREFS).events;
  it('is the first note of a tie for any of its continuations', () => {
    expect(headOf(events, events[3].id)).toBe(events[1].id);
    expect(headOf(events, events[2].id)).toBe(events[1].id);
  });
  it('is the note itself when it is not a continuation', () => {
    expect(headOf(events, events[1].id)).toBe(events[1].id);
    expect(headOf(events, events[4].id)).toBe(events[4].id);
  });
  it('is the id itself when no event has it', () => {
    expect(headOf(events, 'nope')).toBe('nope');
  });
});
