import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { buildScale } from '../../domain/scales';
import { maxTouchZoom, touchFormat } from '../../domain/playMode';
import { scaleFormat } from '../../render/ScaleStaff';
import { defaultZoom } from '../../state/playModePrefs';
import { useApp } from '../../state/store';
import { fingeringPanelModule } from '../../ui/fingering/useFingeringPanel';
import { playModeModule } from '../../ui/usePlayModeLoad';
import Scales, { touchScalesModule } from '../Scales';

vi.mock('../../pdf/request', () => ({ requestScalePdf: vi.fn(async () => {}), scalePdfModule: { prefetch: vi.fn() } }));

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

async function renderScales() {
  render(<MemoryRouter initialEntries={['/scales']}><Scales /></MemoryRouter>);
  // The touch layout is a chunk of its own: wait until it has arrived.
  await act(async () => { await touchScalesModule.load(); });
}

/** The scale shown on screen; the desktop-format copy for print is hidden on screen. */
const preview = () => document.querySelector<HTMLElement>('[data-preview]')!;
const caption = () => within(preview()).getByRole('heading', { level: 2 }).textContent;
const foldHead = () => [...document.querySelectorAll('summary')].find(h => h.firstElementChild?.textContent === 'Settings')!;
const types = () => screen.getByRole('group', { name: 'Scale' });
const keys = () => screen.getByRole('group', { name: 'Key' });
const noteHits = () => [...preview().querySelectorAll<SVGRectElement>('[data-note-hit]')];
/** The name of the note the preview marks as selected, or null. */
const marked = () => {
  const notes = [...preview().querySelectorAll('[data-note]')];
  const k = notes.findIndex(n => n.getAttribute('data-selected') === 'true');
  return k < 0 ? null : preview().querySelectorAll('[data-name]')[k].textContent;
};
const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

beforeAll(async () => { await fingeringPanelModule.load(); await playModeModule.load(); });
beforeEach(() => {
  localStorage.clear();
  useApp.setState({ instId: 'asax', doc: null });
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('phone (390 × 844)', () => {
  beforeEach(() => touch(390, 844));

  it('the instrument menu, scale types, keys, the folded settings, Play mode, then the preview; no Fingering button', async () => {
    await renderScales();
    // Under the frame's title, the instrument's name with the menu over it, and More.
    const top = screen.getByRole('combobox', { name: 'Instrument' }).closest('[data-print-hide]')!;
    expect(top).toHaveTextContent(/^Alto sax \(E♭\)/);
    expect(within(top as HTMLElement).getByRole('button', { name: 'More' })).toBeInTheDocument();
    const order = [
      screen.getByRole('combobox', { name: 'Instrument' }), types(), keys(), foldHead(),
      screen.getByRole('button', { name: 'Play mode' }), preview(),
    ];
    order.slice(1).forEach((el, k) => expect(follows(order[k], el)).toBe(true));
    expect(foldHead()).toHaveTextContent('1 octave · up');
    expect(screen.queryByRole('button', { name: 'Fingering' })).toBeNull();
    // The frame shows "Scales"; the page's heading stays for screen readers.
    expect(screen.getByRole('heading', { level: 1, name: 'Scales with fingerings' }).className).toMatch(/srOnly/);
    // The rows swipe inside themselves, out to the screen's edges, under their headings; no hairline between them.
    expect(types().className).toMatch(/bleed/);
    expect(keys().className).toMatch(/bleed/);
    expect(screen.getByText('Scale', { selector: 'span' }).id).toBe(types().getAttribute('aria-labelledby'));
    expect(keys().parentElement!.className).not.toMatch(/split/);
  });

  it('a row that scrolls fades at the side with more, and its pill follows the scroll', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(500);
    await renderScales();
    const box = types().parentElement!;
    expect(box).toHaveAttribute('data-overflow');
    expect(box).toHaveAttribute('data-end');
    expect(box).not.toHaveAttribute('data-start');
    expect(box.style.getPropertyValue('--swipe-progress')).toBe('0');
    types().scrollLeft = 250;
    fireEvent.scroll(types());
    expect(box).toHaveAttribute('data-start');
    expect(box).toHaveAttribute('data-end');
    expect(box.style.getPropertyValue('--swipe-progress')).toBe('0.5');
    types().scrollLeft = 500;
    fireEvent.scroll(types());
    expect(box).not.toHaveAttribute('data-end');
    expect(box.style.getPropertyValue('--swipe-progress')).toBe('1');
  });

  it('a row that fits shows no fade and no pill', async () => {
    await renderScales();
    const box = types().parentElement!;
    for (const name of ['data-overflow', 'data-start', 'data-end']) expect(box).not.toHaveAttribute(name);
  });

  it('scale types and keys are buttons that say which is on', async () => {
    await renderScales();
    expect(within(types()).getByRole('button', { name: 'Major' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(keys()).getByRole('button', { name: 'C · sounds E♭' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(within(types()).getByRole('button', { name: 'Natural minor' }));
    expect(caption()).toBe('Alto sax in E♭ · C natural minor · sounds E♭ natural minor');
    expect(within(types()).getByRole('button', { name: 'Natural minor' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('a current choice out of sight in its row scrolls into view; one in sight does not move', async () => {
    // Every row 390 px wide from the left edge; a pressed key chip at 500 px, past its right end.
    const rect = (left: number, width: number) => ({ left, right: left + width, top: 0, bottom: 44, width, height: 44, x: left, y: 0 }) as DOMRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (this.getAttribute('role') === 'group') return rect(0, 390);
      // The key row is the group under the heading "Key".
      const keyChip = this.closest('[role="group"]')?.previousElementSibling?.textContent === 'Key' && this.getAttribute('aria-pressed') === 'true';
      return keyChip ? rect(500, 44) : rect(10, 44);
    });
    await renderScales();
    const scrolled = vi.mocked(Element.prototype.scrollIntoView);
    expect(scrolled).toHaveBeenCalledTimes(1);
    expect(scrolled.mock.contexts[0]).toBe(within(keys()).getByRole('button', { name: 'C · sounds E♭' }));
    expect(scrolled).toHaveBeenCalledWith({ inline: 'center', block: 'nearest' });
    await user.click(within(keys()).getByRole('button', { name: 'G · sounds B♭' }));
    expect(scrolled).toHaveBeenCalledTimes(2);
  });

  it('a key chip changes the scale', async () => {
    await renderScales();
    expect(caption()).toBe('Alto sax in E♭ · C major · sounds E♭ major');
    await user.click(within(keys()).getByRole('button', { name: 'D · sounds F' }));
    expect(caption()).toBe('Alto sax in E♭ · D major · sounds F major');
    expect(within(keys()).getByRole('button', { name: 'D · sounds F' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('the settings fold open on a tap with range, direction and options; the open state is stored', async () => {
    const { unmount } = render(<MemoryRouter><Scales /></MemoryRouter>);
    await act(async () => { await touchScalesModule.load(); });
    const card = () => foldHead().parentElement!;
    expect(card()).not.toHaveAttribute('open');
    await user.click(foldHead());
    expect(card()).toHaveAttribute('open');
    const body = within(card());
    expect(body.getByRole('radiogroup', { name: 'Range' })).toBeInTheDocument();
    expect(body.getByRole('radiogroup', { name: 'Direction' })).toBeInTheDocument();
    expect(body.getByRole('radiogroup', { name: 'Name keys by' })).toBeInTheDocument();
    expect(body.getByLabelText('Show alternate fingerings')).toBeInTheDocument();
    expect(body.getByLabelText('Note names')).toBeInTheDocument();
    // A details element reports its toggle in a task of its own.
    await waitFor(() => expect(JSON.parse(localStorage.getItem('fingerscore.scales')!).touchSettingsOpen).toBe(true));
    await user.click(body.getByRole('radio', { name: 'Up & down' }));
    expect(foldHead()).toHaveTextContent('1 octave · up & down');
    unmount();
    await renderScales();
    expect(foldHead().parentElement).toHaveAttribute('open');
  });

  it('a tap on a chart opens its fingering in a sheet named for the note', async () => {
    await renderScales();
    fireEvent.click(noteHits()[2]);
    const sheet = await screen.findByRole('dialog', { name: 'E4 · fingering' });
    await user.click(within(sheet).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a tap in a note\'s column selects it and opens its Note sheet; after the sheet, a tap on it again unselects it', async () => {
    await renderScales();
    expect(preview().querySelector('[data-mark="selected"]')).toBeNull();
    fireEvent.click(noteHits()[2]);
    const sheet = await screen.findByRole('dialog', { name: 'E4 · fingering' });
    expect(marked()).toBe('E4');
    expect(preview().querySelectorAll('[data-mark="selected"]')).toHaveLength(1);
    await user.click(within(sheet).getByRole('button', { name: 'Done' }));
    // Closing the sheet keeps the note selected, as on the sheet page.
    expect(marked()).toBe('E4');
    fireEvent.click(noteHits()[2]);
    expect(marked()).toBeNull();
    expect(preview().querySelector('[data-mark="selected"]')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a tap on a chart selects its note too; a change of key clears the selection', async () => {
    await renderScales();
    fireEvent.click(noteHits()[1]);
    const sheet = await screen.findByRole('dialog', { name: 'D4 · fingering' });
    expect(marked()).toBe('D4');
    await user.click(within(sheet).getByRole('button', { name: 'Done' }));
    await user.click(within(keys()).getByRole('button', { name: 'D · sounds F' }));
    expect(marked()).toBeNull();
    // A tap on the key already on keeps the selection.
    fireEvent.click(noteHits()[0]);
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Done' }));
    await user.click(within(keys()).getByRole('button', { name: 'D · sounds F' }));
    expect(marked()).toBe('D4');
  });

  it('a change of key clears the picks, as on the desktop, and the Note sheet then opens on a note of the new scale', async () => {
    await renderScales();
    await user.click(within(keys()).getByRole('button', { name: 'F · sounds A♭' }));   // B♭4 has four fingerings
    fireEvent.click(noteHits()[3]);
    const sheet = await screen.findByRole('dialog', { name: 'B♭4 · fingering' });
    // A pick in the sheet: an alternate that is not the automatic one.
    const alternate = within(sheet).getAllByRole('button').find(b => /^Alternate \d/.test(b.textContent ?? ''))!;
    await user.click(alternate);
    expect(screen.getByText(/· 1 changed by you$/)).toBeInTheDocument();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Done' }));
    // The sheet is modal: change the key after closing it.
    await user.click(within(keys()).getByRole('button', { name: 'G · sounds B♭' }));
    expect(screen.queryByText(/· 1 changed by you$/)).toBeNull();
    expect(document.querySelectorAll('[data-overridden]')).toHaveLength(0);
    fireEvent.click(noteHits()[0]);
    const names = [...preview().querySelectorAll('[data-name]')].map(n => n.textContent);
    // The sheet's title is a note of the new scale.
    expect(await screen.findByRole('dialog', { name: new RegExp(`^(${names.join('|')}) · fingering$`) })).toBeInTheDocument();
  });

  it('Play mode is a button with the screen icon that opens Play mode', async () => {
    await renderScales();
    const button = screen.getByRole('button', { name: 'Play mode' });
    expect([...button.querySelectorAll('path')].map(p => p.getAttribute('d'))).toEqual(['M4 5h16v11H4zM9 20h6M12 16v4']);
    expect(button).toHaveTextContent(/^Play mode$/);
    await user.click(button);
    expect(await screen.findByRole('region', { name: 'Play mode' })).toBeInTheDocument();
  });

  it('Play mode fills the width: each line is as wide as the format and holds the notes it fits, with the key signature counted', async () => {
    // A key with accidentals (pitch class 6, six flats; with sig 0 the line would hold a different count), whole range up and down.
    localStorage.setItem('fingerscore.scales', JSON.stringify({ inst: 'asax', tonicPc: 6, range: 'all', direction: 'updown' }));
    const room = 390;
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(room);
    await renderScales();
    await user.click(screen.getByRole('button', { name: 'Play mode' }));
    const region = await screen.findByRole('region', { name: 'Play mode' });
    const sig = buildScale({ inst: 'asax', scale: 'maj', tonicPc: 6, range: 'all', direction: 'updown' }).sig;
    expect(sig).not.toBe(0);
    const zoom = Math.min(defaultZoom('phone'), maxTouchZoom(room, sig));
    const format = scaleFormat(touchFormat(room, zoom).systemWidth, sig);
    const boxes = [...region.querySelectorAll<HTMLElement>('[data-line-box]')];
    expect(boxes.length).toBeGreaterThan(1);
    expect(format.width).toBeLessThan(860);
    for (const box of boxes) expect(Number.parseFloat(box.style.width)).toBe(format.width);
    expect(boxes[0].querySelectorAll('[data-note]')).toHaveLength(format.notesPerLine);
  });

  it('Play mode shows the scale on the paper that fills its box, not the desktop\'s 940 px paper', async () => {
    await renderScales();
    await user.click(screen.getByRole('button', { name: 'Play mode' }));
    const region = await screen.findByRole('region', { name: 'Play mode' });
    const paper = within(region).getByRole('region', { name: 'Scale' });
    expect(paper.className).toMatch(/paperFill/);
    expect(paper.style.width).toBe('');
  });

  it('More holds Save as PDF and Print', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    await renderScales();
    await user.click(screen.getByRole('button', { name: 'More' }));
    const menu = screen.getByRole('dialog');
    expect(within(menu).getByRole('button', { name: 'Save as PDF' })).toBeInTheDocument();
    await user.click(within(menu).getByRole('button', { name: 'Print' }));
    expect(print).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('the preview does not print; a desktop-format copy does, hidden on screen', async () => {
    await renderScales();
    expect(preview().closest('[data-print-hide]')).not.toBeNull();
    const printed = document.querySelector('[data-print-scale]')!;
    expect(printed).not.toBe(preview());
    expect(printed.closest('[data-print-only]')).not.toBeNull();
    expect(printed.querySelectorAll('[data-chart-hit]')).toHaveLength(0);
  });
});

describe('tablet (820 × 1180)', () => {
  beforeEach(() => touch(820, 1180));

  const toolbar = () => screen.getByRole('group', { name: 'Scales tools' });
  const inspector = () => screen.queryByRole('complementary', { name: 'Inspector' });
  const inspectorButton = () => within(toolbar()).getByRole('button', { name: 'Inspector' });
  const fingeringHead = () => [...inspector()!.querySelectorAll('summary')].find(h => h.firstElementChild?.textContent === 'Fingering')!;

  it('a toolbar: Sidebar, the title over the instrument menu, Play mode, More, Inspector; no Fingering button', async () => {
    await renderScales();
    const bar = toolbar();
    expect(within(bar).getAllByRole('button').map(b => b.getAttribute('aria-label') ?? b.textContent))
      .toEqual(['Sidebar', 'Play mode', 'More', 'Inspector']);
    expect(within(bar).getByRole('button', { name: 'Sidebar' })).toHaveAttribute('aria-expanded', 'false');
    expect(bar).toHaveTextContent(/^ScalesAlto sax \(E♭\)/);
    const menu = within(bar).getByRole('combobox', { name: 'Instrument' });
    expect(menu).toHaveValue('asax');
    expect(screen.getByRole('heading', { level: 1, name: 'Scales with fingerings' }).className).toMatch(/srOnly/);
    expect(screen.queryByRole('button', { name: 'Fingering' })).toBeNull();
    // The choices and the preview in the column, the inspector after them.
    const order = [types(), keys(), foldHead(), preview(), inspector()!];
    order.slice(1).forEach((el, k) => expect(follows(order[k], el)).toBe(true));
  });

  it('the instrument menu in the toolbar changes the instrument, and the name under the title', async () => {
    await renderScales();
    await user.selectOptions(within(toolbar()).getByRole('combobox', { name: 'Instrument' }), 'fl');
    expect(toolbar()).toHaveTextContent(/^ScalesFlute \(C\)/);
    expect(within(keys()).getByRole('button', { name: 'C' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('the scale types and the keys swipe in one row each, under a heading; a hairline parts them', async () => {
    await renderScales();
    expect(types().className).not.toMatch(/bleed/);
    expect(types()).not.toHaveAttribute('aria-label');
    expect(screen.getByText('Scale', { selector: 'span' }).id).toBe(types().getAttribute('aria-labelledby'));
    expect(screen.getByText('Key', { selector: 'span' }).id).toBe(keys().getAttribute('aria-labelledby'));
    expect(keys().parentElement!.className).toMatch(/split/);
    expect(types().parentElement!.className).not.toMatch(/split/);
  });

  it('in portrait Play mode shows its icon and its name; it opens Play mode', async () => {
    await renderScales();
    const button = within(toolbar()).getByRole('button', { name: 'Play mode' });
    expect(button).not.toHaveAttribute('aria-label');
    expect(button).toHaveTextContent(/^Play mode$/);
    expect([...button.querySelectorAll('path')].map(p => p.getAttribute('d'))).toEqual(['M4 5h16v11H4zM9 20h6M12 16v4']);
    await user.click(button);
    expect(await screen.findByRole('region', { name: 'Play mode' })).toBeInTheDocument();
  });

  it('the inspector shows by default, its Fingering card open with no note selected', async () => {
    await renderScales();
    expect(inspectorButton()).toHaveAttribute('aria-pressed', 'true');
    expect(fingeringHead().parentElement).toHaveAttribute('open');
    expect(within(inspector()!).getByText('No note selected')).toBeInTheDocument();
    expect(within(inspector()!).getByText('Tap a note to see its fingering here.')).toBeInTheDocument();
  });

  it('a tap on a chart fills the Fingering card with the note, and brings a hidden inspector back', async () => {
    await renderScales();
    fireEvent.click(noteHits()[2]);
    await within(fingeringHead()).findByText('E4');
    expect(inspector()!.querySelector('[data-fingering-panel]')).not.toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    // Hidden, the inspector comes back on the next tap, on another note.
    await user.click(inspectorButton());
    expect(inspector()).toBeNull();
    expect(inspectorButton()).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(noteHits()[3]);
    await within(fingeringHead()).findByText('F4');
    expect(inspectorButton()).toHaveAttribute('aria-pressed', 'true');
  });

  it('a tap in a note\'s column selects it and fills the Fingering card; a tap on it again unselects it, the card keeps the note', async () => {
    await renderScales();
    await user.click(inspectorButton());
    expect(inspector()).toBeNull();
    fireEvent.click(noteHits()[2]);
    await within(fingeringHead()).findByText('E4');
    expect(marked()).toBe('E4');
    expect(inspector()!.querySelector('[data-fingering-panel]')).not.toBeNull();
    fireEvent.click(noteHits()[2]);
    expect(marked()).toBeNull();
    expect(within(fingeringHead()).getByText('E4')).toBeInTheDocument();
    expect(inspector()!.querySelector('[data-fingering-panel]')).not.toBeNull();
  });

  it('‹ › in the inspector move the selection with the note', async () => {
    await renderScales();
    fireEvent.click(noteHits()[1]);
    await within(fingeringHead()).findByText('D4');
    expect(marked()).toBe('D4');
    await user.click(within(inspector()!).getByRole('button', { name: 'Next note' }));
    await within(fingeringHead()).findByText('E4');
    expect(marked()).toBe('E4');
    await user.click(within(inspector()!).getByRole('button', { name: 'Previous note' }));
    await within(fingeringHead()).findByText('D4');
    expect(marked()).toBe('D4');
  });

  it('the inspector button hides and shows the inspector; a folded Fingering card opens on a tap on a chart', async () => {
    await renderScales();
    await user.click(inspectorButton());
    expect(inspector()).toBeNull();
    await user.click(inspectorButton());
    expect(inspector()).not.toBeNull();
    await user.click(fingeringHead());
    await waitFor(() => expect(fingeringHead().parentElement).not.toHaveAttribute('open'));
    fireEvent.click(noteHits()[0]);
    await waitFor(() => expect(fingeringHead().parentElement).toHaveAttribute('open'));
  });

  it('I shows and hides the fingering in the inspector, and brings a hidden inspector back', async () => {
    await renderScales();
    await user.click(inspectorButton());
    expect(inspector()).toBeNull();
    await user.keyboard('i');
    expect(inspector()).not.toBeNull();
    await within(fingeringHead()).findByText('C4');
    await user.keyboard('i');
    expect(within(inspector()!).getByText('No note selected')).toBeInTheDocument();
  });

  it('I opens the fingering and marks its note; I and Esc close it and clear the mark', async () => {
    await renderScales();
    expect(marked()).toBeNull();
    await user.keyboard('i');
    await within(fingeringHead()).findByText('C4');
    expect(marked()).toBe('C4');
    await user.keyboard('i');
    expect(marked()).toBeNull();
    await user.keyboard('i');
    expect(marked()).toBe('C4');
    await user.click(within(inspector()!).getByRole('button', { name: 'Next note' }));
    await within(fingeringHead()).findByText('D4');
    await user.keyboard('{Escape}');
    expect(within(inspector()!).getByText('No note selected')).toBeInTheDocument();
    expect(marked()).toBeNull();
  });

  it('Esc in the inspector\'s fingering closes it and brings the focus to the Inspector button', async () => {
    await renderScales();
    fireEvent.click(noteHits()[1]);
    await within(fingeringHead()).findByText('D4');
    await user.click(within(inspector()!).getByRole('button', { name: 'Next note' }));
    await within(fingeringHead()).findByText('E4');
    await user.keyboard('{Escape}');
    expect(within(inspector()!).getByText('No note selected')).toBeInTheDocument();
    expect(inspectorButton()).toHaveFocus();
  });

  it('More holds Save as PDF and Print', async () => {
    await renderScales();
    await user.click(within(toolbar()).getByRole('button', { name: 'More' }));
    const menu = screen.getByRole('dialog');
    expect(within(menu).getByRole('button', { name: 'Save as PDF' })).toBeInTheDocument();
    expect(within(menu).getByRole('button', { name: 'Print' })).toBeInTheDocument();
  });
});

describe('tablet (1180 × 820)', () => {
  beforeEach(() => touch(1180, 820));

  it('in landscape Play mode shows its icon and its name', async () => {
    await renderScales();
    const button = within(screen.getByRole('group', { name: 'Scales tools' })).getByRole('button', { name: 'Play mode' });
    expect(button).not.toHaveAttribute('aria-label');
    expect(button).toHaveTextContent(/^Play mode$/);
    expect(button.querySelector('svg')).not.toBeNull();
  });
});
