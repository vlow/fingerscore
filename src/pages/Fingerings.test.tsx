import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useApp } from '../state/store';
import Fingerings from './Fingerings';

const user = userEvent.setup();

function Address() {
  return <output data-testid="address">{useLocation().search}</output>;
}

const renderAt = (query: string) => render(
  <MemoryRouter initialEntries={[`/fingerings${query}`]}>
    <Routes><Route path="/fingerings" element={<><Fingerings /><Address /></>} /></Routes>
  </MemoryRouter>,
);

const view = () => screen.getByRole('region', { name: /^Fingering for / });
const note = () => within(view()).getAllByRole('paragraph')[0].textContent;
const address = () => screen.getByTestId('address').textContent;
const info = () => within(view()).getByRole('status').textContent;
/** Keys by finger: a section per hand, every key as a button. */
const hands = () => ['Left hand', 'Right hand'].map(name => screen.getByRole('region', { name }));
const keyButtons = () => hands().flatMap(h => within(h).getAllByRole('button'));
/** The keys the fingering presses, by their accessible names. */
const press = () => keyButtons().map(b => b.textContent ?? '').filter(t => / pressed$|, pressed$/.test(t)).map(t => t.replace(/, (half )?pressed$/, ''));
const keyButton = (name: RegExp) => keyButtons().find(b => name.test(b.textContent ?? ''))!;

beforeEach(() => {
  localStorage.clear();
  useApp.setState({ instId: 'asax' });
});

it('opens on the note of the address, with the keys to press and every sourced fingering', () => {
  renderAt('?inst=asax&note=Bb4');
  expect(screen.getByRole('heading', { level: 1, name: 'Fingerings' })).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'for instrument' })).toHaveValue('asax');
  expect(note()).toBe('B♭4');
  expect(within(view()).getByText('written · sounds D♭4')).toBeInTheDocument();
  expect(press()).toEqual(['B key', 'A key', 'Side B♭']);
  const alternates = within(view()).getAllByRole('button', { name: /^(Standard|Alternate \d)/ });
  expect(alternates.map(b => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false', 'false']);
});

it('opens on the preferred instrument and its written C5 without an address', () => {
  useApp.setState({ instId: 'cl' });
  renderAt('');
  expect(screen.getByRole('combobox', { name: 'for instrument' })).toHaveValue('cl');
  expect(note()).toBe('C5');
});

it('shows a picked alternate, names it and keeps it in the address', async () => {
  renderAt('?inst=asax&note=Bb4');
  await user.click(within(view()).getByRole('button', { name: /^Alternate 1/ }));
  expect(within(view()).getByText('Alto sax in E♭ · Alternate 1 · bis key')).toBeInTheDocument();
  expect(address()).toBe('?inst=asax&note=Bb4&alt=2');
  expect(press()).toContain('Bis B♭');
});

it('highlights a key from the keys by finger in the chart and on the drawing, and pins it until Esc', async () => {
  renderAt('?inst=asax&note=Bb4');
  await user.hover(keyButton(/^Side B♭/));
  expect(info()).toBe('Side B♭ · right index, side · pressed');
  // The chart's key and both drawings' key show the accent ring.
  expect(document.querySelectorAll('[data-key="sBb"] [stroke-width="0.9"], [data-key="sBb"] [stroke-width="3"]').length).toBeGreaterThanOrEqual(2);
  await user.click(keyButton(/^Side B♭/));
  await user.unhover(keyButton(/^Side B♭/));
  expect(info()).toBe('Side B♭ · right index, side · pressed');
  await user.keyboard('{Escape}');
  expect(info()).toMatch(/^Point at a key/);
});

it('unpins a key clicked a second time in the chart, though the pointer is still on it', async () => {
  renderAt('?inst=asax&note=Bb4');
  const chartKey = document.querySelector<SVGGElement>('[data-chart-keys] [data-key="sBb"]')!;
  await user.click(chartKey);
  expect(info()).toBe('Side B♭ · right index, side · pressed');
  await user.click(chartKey);
  expect(info()).toBe('Point at a key');
  expect(document.querySelectorAll('[data-key="sBb"] [stroke-width="0.9"], [data-key="sBb"] [stroke-width="3"]')).toHaveLength(0);
});

it('draws the copies of the keys on top without taking the pointer', () => {
  renderAt('?inst=asax&note=Bb4');
  const copies = document.querySelectorAll('g[pointer-events="none"] [data-key]');
  expect(copies.length).toBeGreaterThan(0);
});

it('reaches every key from the keyboard through the keys by finger; the chart and drawings are pointer-only', async () => {
  renderAt('?inst=asax&note=Bb4');
  // The chart's and drawings' keys sit too close together to be controls: no button role, no tab stop.
  expect(document.querySelectorAll('[data-key][role], [data-key][tabindex]')).toHaveLength(0);
  expect(keyButtons()).toHaveLength(23);
  expect(within(hands()[0]).getByText('2 pressed')).toBeInTheDocument();
  expect(within(hands()[1]).getByText('1 pressed')).toBeInTheDocument();
  fireEvent.focus(keyButton(/^Palm D/));
  expect(info()).toBe('Palm D · left palm');
  fireEvent.focus(keyButton(/^B key/));
  expect(info()).toBe('B key · left index · pressed');
});

it('names the notes as they sound, and picks a note from its sounding name', async () => {
  renderAt('?inst=asax&note=Bb4');
  await user.click(screen.getByRole('radio', { name: 'It sounds' }));
  expect(address()).toBe('?inst=asax&note=Bb4&by=sound');
  expect(note()).toBe('D♭4');
  expect(within(view()).getByText('sounds · you read B♭4')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: /^Staff showing D♭4\./ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'D♭4, more than one fingering' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.keyDown(window, { key: 'c' }); // the sounding C nearest D♭4: C4, written A4
  expect(note()).toBe('C4');
  expect(address()).toBe('?inst=asax&note=A4&by=sound');
});

it('hides the switch for an instrument in C', () => {
  renderAt('?inst=fl&note=C5&by=sound');
  expect(screen.queryByRole('radio', { name: 'It sounds' })).toBeNull();
  expect(note()).toBe('C5');
});

it('changes the note with the keys, not while typing', async () => {
  renderAt('?inst=asax&note=Bb4');
  fireEvent.keyDown(window, { key: 'ArrowUp' });
  expect(note()).toBe('B4');
  fireEvent.keyDown(window, { key: 'ArrowDown', ctrlKey: true });
  expect(note()).toBe('B3');
  fireEvent.keyDown(window, { key: 'e' });
  expect(note()).toBe('E4');
  fireEvent.keyDown(window, { key: 'ArrowDown', ctrlKey: true });
  expect(note()).toBe('E4'); // E3 is below the alto's range
  const field = document.createElement('input');
  document.body.append(field);
  fireEvent.keyDown(field, { key: 'g' });
  expect(note()).toBe('E4');
  field.remove();
});

it('offers the soprano saxophone straight or curved and remembers the choice', async () => {
  renderAt('?inst=ssax&note=C5');
  expect(screen.getByRole('group', { name: /^Soprano saxophone: front/ })).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: 'Curved' }));
  expect(screen.getByRole('group', { name: /^Curved soprano saxophone/ })).toBeInTheDocument();
  expect(address()).toBe('?inst=ssax&note=C5&shape=curved');
  expect(JSON.parse(localStorage.getItem('fingerscore.fingerings')!)).toEqual({ soprano: 'curved' });
});

it('says so when a note has no sourced fingering, and presses nothing', () => {
  renderAt('?inst=ssax&note=Bb6'); // a documented gap (fingering-gaps.json)
  expect(within(view()).getByText('No sourced fingering for this note. fingerscore never guesses.')).toBeInTheDocument();
  expect(press()).toEqual([]);
});

describe('range strip', () => {
  const strip = () => screen.getByRole('group', { name: 'Notes of the range' });
  const shownNotes = () => within(strip()).getAllByRole('button').map(b => b.textContent);

  it('lists the whole range while unmeasured, marks alternates and extended notes, and picks a note', async () => {
    renderAt('?inst=asax&note=Bb4');
    expect(shownNotes()).toHaveLength(39); // B♭3 … C7
    expect(within(strip()).getByRole('button', { name: 'B♭4, more than one fingering' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(strip()).getByRole('button', { name: /^C7, .*extended$/ })).toBeInTheDocument();
    await user.click(within(strip()).getByRole('button', { name: /^D5/ }));
    expect(note()).toBe('D5');
    expect(address()).toBe('?inst=asax&note=D5');
  });

  describe('narrower than the range', () => {
    const original = globalThis.ResizeObserver;
    beforeEach(() => {
      // Ten notes of 36 px fit in 360 px.
      globalThis.ResizeObserver = class {
        constructor(private readonly report: ResizeObserverCallback) {}
        observe() { this.report([{ contentRect: { width: 360 } } as ResizeObserverEntry], this as unknown as ResizeObserver); }
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    });
    afterEach(() => { globalThis.ResizeObserver = original; });

    it('shows what fits around the note, names the rest as page buttons, and follows a note chosen elsewhere', async () => {
      renderAt('?inst=asax&note=Bb3');
      expect(shownNotes()).toEqual(['B♭3', 'B3', 'C4', 'D♭4', 'D4', 'E♭4', 'E4', 'F4', 'G♭4', 'G4']);
      expect(screen.queryByRole('button', { name: /^Show lower notes/ })).toBeNull();
      await user.click(screen.getByRole('button', { name: 'Show higher notes, A♭4 – C7' }));
      expect(shownNotes()[0]).toBe('G♭4'); // eight notes on: a screenful of ten minus two
      expect(screen.getByRole('button', { name: 'Show lower notes, B♭3 – F4' })).toBeInTheDocument();
      fireEvent.keyDown(window, { key: 'ArrowUp', ctrlKey: true });
      expect(note()).toBe('B♭4');
      fireEvent.keyDown(window, { key: 'ArrowUp', ctrlKey: true });
      fireEvent.keyDown(window, { key: 'ArrowUp', ctrlKey: true });
      fireEvent.keyDown(window, { key: 'ArrowUp' });
      fireEvent.keyDown(window, { key: 'ArrowUp' });
      expect(note()).toBe('C7');
      expect(shownNotes()[shownNotes().length - 1]).toBe('C7');
      fireEvent.wheel(strip(), { deltaX: -80 });
      expect(shownNotes()[shownNotes().length - 1]).toBe('B♭6');
    });
  });
});

it('draws the staff with the chosen note and a picker caption', () => {
  renderAt('?inst=asax&note=Bb4');
  expect(screen.getByRole('img', { name: /^Staff showing B♭4\./ })).toBeInTheDocument();
  expect(screen.getByText(/Shaded: outside the range of the instrument\./)).toBeInTheDocument();
});

it('puts ♭ ♮ ♯ before the note on the staff: the letter stays, only the accidental changes', async () => {
  renderAt('?inst=asax&note=G4');
  const accidental = (name: string) => within(screen.getByRole('group', { name: 'Accidental' })).getByRole('button', { name });
  const staff = () => screen.getByRole('img', { name: /^Staff showing / }).getAttribute('aria-label');
  expect(accidental('Natural')).toHaveAttribute('aria-pressed', 'true');
  await user.click(accidental('Sharp'));
  expect(note()).toBe('G♯4'); // not A♭4
  expect(staff()).toMatch(/^Staff showing G♯4\./);
  expect(accidental('Sharp')).toHaveAttribute('aria-pressed', 'true');
  expect(address()).toBe('?inst=asax&note=Ab4');
  await user.click(accidental('Flat'));
  expect(note()).toBe('G♭4');
  await user.click(accidental('Natural'));
  expect(note()).toBe('G4');
  // ♯ on B is B♯, which sounds as C: the note stays on the B line.
  fireEvent.keyDown(window, { key: 'b' });
  await user.click(accidental('Sharp'));
  expect(note()).toBe('B♯4');
  expect(address()).toBe('?inst=asax&note=C5');
  // Any other way to the note names it as the app does again.
  fireEvent.keyDown(window, { key: 'ArrowUp' });
  fireEvent.keyDown(window, { key: 'ArrowDown' });
  expect(note()).toBe('C5');
});

it('disables an accidental whose note is outside the range', () => {
  renderAt('?inst=asax&note=Bb3'); // the alto's lowest note
  const accidental = (name: string) => within(screen.getByRole('group', { name: 'Accidental' })).getByRole('button', { name });
  expect(accidental('Flat')).toHaveAttribute('aria-pressed', 'true');
  expect(accidental('Natural')).toBeEnabled();
  fireEvent.keyDown(window, { key: 'ArrowDown' }); // nothing below B♭3
  expect(note()).toBe('B♭3');
  renderAt('?inst=asax&note=C4');
  const all = screen.getAllByRole('group', { name: 'Accidental' });
  expect(within(all[all.length - 1]).getByRole('button', { name: 'Flat' })).toBeEnabled(); // C♭4 is B3
});

it('lists every fingering of the note under the chart, with its tip', () => {
  renderAt('?inst=asax&note=Bb4');
  expect(screen.getByRole('heading', { name: 'Fingerings 4' })).toBeInTheDocument();
  expect(within(view()).getByRole('button', { name: /^Alternate 3/ })).toHaveTextContent('1 + 2 (sharp; next to F♯)');
});
