import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { DEFAULT_PREFS } from '../../domain/transpose';
import type { ParsedSong, ParsedTrack, RawNote } from '../../import/types';
import { useApp } from '../../state/store';
import { useState } from 'react';
import ChoosePart, { type MakeAction } from './ChoosePart';

vi.mock('../../audio/player', () => ({ previewTrack: vi.fn(), stopPreview: vi.fn() }));

const quarters = (pitches: number[][]): RawNote[] => pitches.flatMap((chord, i) => chord.map(midi => ({ start: i, dur: 1, midi })));

function track(id: string, name: string, more: Partial<ParsedTrack>): ParsedTrack {
  return { id, name, instrument: '', channel: null, percussion: false, notes: [], lyrics: [], chords: [], ...more };
}

/** Two bars: a melody with lyrics on flute, chords on clarinet. */
function twoParts(): ParsedSong {
  const melody = quarters([[72], [74], [76], [77], [79], [77], [76], [74]]);
  return {
    file: 'two.mid', format: 'MIDI', timeSig: [4, 4], tempo: 120, title: '', key: null, pickup: 0, marks: [], dropped: [],
    tracks: [
      track('m', 'Melody', { instrument: 'flute', channel: 1, notes: melody, lyrics: melody.map((n, i) => ({ at: n.start, text: `la${i}` })) }),
      track('h', 'Harmony', { instrument: 'clarinet', channel: 2, notes: quarters(Array.from({ length: 8 }, () => [60, 64, 67])) }),
    ],
  };
}

let where = '';
function Probe() {
  where = useLocation().pathname;
  return null;
}

/** ChoosePart with Make where the New sheet's header puts it. */
function WithMake({ song }: { song: ParsedSong }) {
  const [action, setAction] = useState<MakeAction | null>(null);
  return (
    <>
      {action && <button type="button" aria-label={action.name} disabled={action.disabled} onClick={action.make}>Make</button>}
      <ChoosePart song={song} onAction={setAction} />
    </>
  );
}

function renderChoose(song: ParsedSong) {
  useApp.setState({ song, doc: null, instId: 'asax', prefs: DEFAULT_PREFS });
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes><Route path="*" element={<><WithMake song={song} /><Probe /></>} /></Routes>
    </MemoryRouter>,
  );
}

const user = userEvent.setup();
const options = () => screen.getByRole('group', { name: 'Options' });
/** The settings rows: each its name and the value it shows. */
const rowsShown = () => within(options()).getAllByRole('combobox').map(sel => {
  const row = sel.closest('label')!;
  return `${row.firstElementChild!.textContent}: ${row.children[1].textContent}`;
});

beforeEach(() => { vi.clearAllMocks(); where = ''; });

it('lists each part with a radio and its piano roll, under the options as settings rows', () => {
  renderChoose(twoParts());
  expect(screen.getByText('two.mid · 2 parts · 0:04. Pick the one you play on Alto sax in E♭.')).toBeInTheDocument();
  const radios = screen.getAllByRole('radio');
  expect(radios).toHaveLength(2);
  expect(radios[0]).toBeChecked();
  const rows = screen.getAllByTestId('track-row');
  expect(within(rows[0]).getByRole('img', { name: 'Piano roll of Melody' })).toBeInTheDocument();
  expect(within(rows[1]).getByRole('img', { name: 'Piano roll of Harmony' })).toBeInTheDocument();
  expect(within(rows[0]).getByText('Recommended')).toBeInTheDocument();
  expect(within(rows[0]).getByText('Flute · channel 1')).toBeInTheDocument();
  expect(within(rows[0]).getByRole('button', { name: 'Play a preview of Melody' })).toBeInTheDocument();
  // The options come before the parts: Lyrics and Chord symbols, each a row with its value and a select over it.
  expect(options().compareDocumentPosition(rows[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(rowsShown()).toEqual(['Lyrics: 1 · Melody', 'Chord symbols: Detected from Harmony']);
  expect(within(options()).getByRole('combobox', { name: 'Lyrics' })).toHaveValue('m');
  expect(screen.getByText(/One note at a time — ready for the Alto sax/)).toBeInTheDocument();
});

it('Make the sheet from Melody builds the sheet and opens it', async () => {
  renderChoose(twoParts());
  await user.click(screen.getByRole('button', { name: 'Make the sheet from Melody' }));
  expect(useApp.getState().doc?.source.track).toBe('Melody');
  expect(where).toBe('/sheet');
});

it('picking Harmony changes Make and the rows; each row\'s picker changes its value', async () => {
  renderChoose(twoParts());
  await user.click(screen.getAllByRole('radio')[1]);
  expect(screen.getByRole('button', { name: 'Make the sheet from Harmony' })).toBeInTheDocument();
  // A part with chords adds the keep row and says it will be reduced to one line.
  expect(rowsShown()).toEqual(['Lyrics: 1 · Melody', 'Chord symbols: None', 'From chords, keep: Top note (usually the tune)']);
  expect(screen.getByText(/Plays up to 3 notes at once/)).toBeInTheDocument();
  await user.selectOptions(within(options()).getByRole('combobox', { name: 'From chords, keep' }), 'bottom');
  await user.selectOptions(within(options()).getByRole('combobox', { name: 'Lyrics' }), '');
  expect(rowsShown()).toEqual(['Lyrics: None', 'Chord symbols: None', 'From chords, keep: Bottom note']);
});

it('a percussion-only song lists its parts disabled and cannot make a sheet (review focus 4)', () => {
  const song = twoParts();
  renderChoose({ ...song, tracks: song.tracks.map(t => ({ ...t, percussion: true })) });
  const radios = screen.getAllByRole('radio');
  expect(radios).toHaveLength(2);
  for (const r of radios) { expect(r).toBeDisabled(); expect(r).not.toBeChecked(); }
  expect(screen.getAllByText("Can't be played")).toHaveLength(2);
  expect(screen.getByRole('button', { name: /^Make the sheet from/ })).toBeDisabled();
});
