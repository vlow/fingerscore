import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { useApp } from '../../state/store';
import Fingerings, { touchFingeringsModule } from '../Fingerings';

/** A finger on a `width` × `height` viewport: 390 × 844 is a phone, 820 × 1180 an iPad in portrait. */
function touch(width: number, height: number) {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', height);
  vi.stubGlobal('matchMedia', vi.fn((q: string) => ({
    matches: q === '(pointer: coarse)',
    addEventListener: () => {},
    removeEventListener: () => {},
  })));
}

const user = userEvent.setup();

function Address() {
  return <output data-testid="address">{useLocation().search}</output>;
}

async function renderAt(query: string) {
  render(
    <MemoryRouter initialEntries={[`/fingerings${query}`]}>
      <Routes><Route path="/fingerings" element={<><Fingerings /><Address /></>} /></Routes>
    </MemoryRouter>,
  );
  // The touch layout is a chunk of its own: wait until it has arrived.
  await act(async () => { await touchFingeringsModule.load(); });
}

const address = () => screen.getByTestId('address').textContent;
const view = () => screen.getByRole('region', { name: /^Fingering for / });
const noteName = () => within(view()).getAllByRole('paragraph')[0].textContent;
const foldHead = () => [...document.querySelectorAll('summary')].find(h => h.firstElementChild?.textContent === 'Settings')!;
const noteRow = () => screen.getByRole('group', { name: 'Note' });
const chart = () => within(view()).getByRole('group', { name: 'Fingering chart' });
const drawing = () => view().querySelector('figure:not(:has([aria-label="Fingering chart"]))')!;
const alternates = () => within(view()).getAllByRole('button', { name: /^(Standard|Alternate \d)/ });
const keysSummary = () => [...view().querySelectorAll('summary')].find(h => h.textContent?.startsWith('Keys by finger'));
const staffPicker = () => screen.queryByRole('img', { name: /^Staff showing / });
const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

beforeEach(() => {
  localStorage.clear();
  useApp.setState({ instId: 'asax' });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('phone (390 × 844)', () => {
  beforeEach(() => touch(390, 844));

  it('the instrument menu, the note row, the folded settings, the note, chart and drawing, its fingerings, Keys by finger folded', async () => {
    await renderAt('?inst=asax&note=Bb4');
    const menu = screen.getByRole('combobox', { name: 'for instrument' });
    expect(menu.parentElement).toHaveTextContent(/^Alto sax \(E♭\)/);
    // The note row swipes out to the screen's edges, as on Scales; no range strip with page buttons.
    expect(noteRow().className).toMatch(/bleed/);
    expect(screen.queryByRole('group', { name: 'Notes of the range' })).toBeNull();
    const order = [
      menu, noteRow(), foldHead(),
      within(view()).getAllByRole('paragraph')[0], chart(), drawing(), alternates()[0], keysSummary()!,
    ];
    order.slice(1).forEach((el, k) => expect(follows(order[k], el)).toBe(true));
    expect(foldHead()).toHaveTextContent('You read');
    expect(foldHead().closest('details')).not.toHaveAttribute('open');
    expect(keysSummary()!.closest('details')).not.toHaveAttribute('open');
    expect(noteName()).toBe('B♭4');
  });

  it('has no staff picker: the note row replaces it', async () => {
    await renderAt('?inst=asax&note=Bb4');
    expect(staffPicker()).toBeNull();
    expect(screen.queryByRole('group', { name: 'Accidental' })).toBeNull();
  });

  it('keeps the heading for screen readers only: the frame shows the title', async () => {
    await renderAt('');
    expect(screen.getByRole('heading', { level: 1, name: 'Fingerings' }).className).toMatch(/srOnly/);
  });

  it('the fold opens and names the notes as they sound', async () => {
    await renderAt('?inst=asax&note=Bb4');
    await user.click(foldHead());
    expect(foldHead().closest('details')).toHaveAttribute('open');
    await user.click(screen.getByRole('radio', { name: 'It sounds' }));
    expect(address()).toContain('by=sound');
    expect(foldHead()).toHaveTextContent('It sounds');
    expect(noteName()).toBe('D♭4');
  });

  it('a tap in the note row picks that note', async () => {
    await renderAt('?inst=asax&note=Bb4');
    await user.click(within(noteRow()).getByRole('button', { name: /^C5/ }));
    expect(address()).toContain('note=C5');
    expect(noteName()).toBe('C5');
  });

  it('with a keyboard, ↑ moves up a semitone', async () => {
    await renderAt('?inst=asax&note=Bb4');
    await user.keyboard('{ArrowUp}');
    expect(address()).toContain('note=B4');
    expect(noteName()).toBe('B4');
  });

  it('shows one side of the instrument at a time, the first again when the instrument changes', async () => {
    await renderAt('?inst=asax&note=Bb4');
    const sides = () => screen.getByRole('radiogroup', { name: 'Side of the instrument' });
    expect(within(sides()).getByRole('radio', { name: 'Right side, from the front' })).toHaveAttribute('aria-checked', 'true');
    await user.click(within(sides()).getByRole('radio', { name: 'Left side, from behind' }));
    expect(within(sides()).getByRole('radio', { name: 'Left side, from behind' })).toHaveAttribute('aria-checked', 'true');
    await user.selectOptions(screen.getByRole('combobox', { name: 'for instrument' }), 'cl');
    expect(within(sides()).getByRole('radio', { name: 'Front' })).toHaveAttribute('aria-checked', 'true');
  });

  it('a flute has nothing to set: no folded settings', async () => {
    await renderAt('?inst=fl&note=C5');
    expect(foldHead()).toBeUndefined();
  });
});

describe('tablet (820 × 1180)', () => {
  beforeEach(() => touch(820, 1180));

  const toolbar = () => screen.getByRole('group', { name: 'Fingerings tools' });
  const notes = () => screen.getByRole('group', { name: 'Note' });

  it('a toolbar: the sidebar button and the title over the instrument menu; the heading for screen readers', async () => {
    await renderAt('?inst=asax&note=Bb4');
    const bar = toolbar();
    expect(within(bar).getAllByRole('button').map(b => b.getAttribute('aria-label'))).toEqual(['Sidebar']);
    expect(bar).toHaveTextContent(/^FingeringsAlto sax \(E♭\)/);
    expect(within(bar).getByRole('combobox', { name: /instrument/ })).toHaveValue('asax');
    expect(screen.getByRole('heading', { level: 1, name: 'Fingerings' }).className).toMatch(/srOnly/);
    // The note row first, then the settings and the note.
    const order = [notes(), foldHead(), view()];
    order.slice(1).forEach((el, k) => expect(follows(order[k], el)).toBe(true));
    expect(screen.queryByRole('group', { name: 'Notes of the range' })).toBeNull();
  });

  it('the instrument menu changes the instrument and the name under the title', async () => {
    await renderAt('?inst=asax&note=Bb4');
    await user.selectOptions(within(toolbar()).getByRole('combobox', { name: /instrument/ }), 'fl');
    expect(toolbar()).toHaveTextContent(/^FingeringsFlute \(C\)/);
    expect(address()).toMatch(/inst=fl/);
  });

  it('the note row: every note of the range as a chip under the heading Note, the current one pressed; a tap picks a note', async () => {
    await renderAt('?inst=asax&note=Bb4');
    expect(screen.getByText('Note', { selector: 'span' }).id).toBe(notes().getAttribute('aria-labelledby'));
    const chips = within(notes()).getAllByRole('button');
    expect(chips[0]).toHaveAccessibleName('B♭3');
    expect(within(notes()).getByRole('button', { name: 'B♭4, more than one fingering' })).toHaveAttribute('aria-pressed', 'true');
    expect(chips[chips.length - 1].getAttribute('aria-label')).toMatch(/, extended$/);
    await user.click(within(notes()).getByRole('button', { name: 'C5, more than one fingering' }));
    expect(noteName()).toBe('C5');
    expect(within(notes()).getByRole('button', { name: 'C5, more than one fingering' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('no side switch, and two columns: the staff picker, the fingerings and Keys by finger on the right', async () => {
    await renderAt('?inst=asax&note=Bb4');
    expect(screen.queryByRole('radiogroup', { name: 'Side of the instrument' })).toBeNull();
    expect(view().className).toMatch(/beside/);
    const column = staffPicker()!.closest<HTMLElement>('[class*="beforeKeys"]')!;
    expect(column).not.toBeNull();
    expect(within(column).getAllByRole('button', { name: /^(Standard|Alternate \d)/ })).toHaveLength(4);
    expect(within(column).getByRole('heading', { level: 3, name: 'Keys by finger' })).toBeInTheDocument();
    expect(keysSummary()).toBeUndefined();
    // The chart and the drawing stay in the left column.
    expect(column.contains(chart())).toBe(false);
    expect(column.contains(drawing())).toBe(false);
  });

  it('where both views do not fit beside the column, shows one at a time with the switch', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(760);
    await renderAt('?inst=asax&note=Bb4');
    const sides = screen.getByRole('radiogroup', { name: 'Side of the instrument' });
    expect(within(sides).getByRole('radio', { name: 'Right side, from the front' })).toHaveAttribute('aria-checked', 'true');
    expect(view().className).toMatch(/beside/);
    expect(view().className).toMatch(/narrow/);
  });

  it('the staff picker picks a note too, and the fold still names the notes', async () => {
    await renderAt('?inst=asax&note=Bb4');
    expect(foldHead()).toHaveTextContent('You read');
    await user.click(screen.getByRole('button', { name: 'Octave up' }));
    expect(noteName()).toBe('B♭5');
  });
});
