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
const chartHits = () => [...preview().querySelectorAll<SVGRectElement>('[data-chart-hit]')];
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

  it('instrument, scale types, keys, the folded settings, Play mode, then the preview; no Fingering button', async () => {
    await renderScales();
    const order = [
      screen.getByRole('combobox', { name: 'Instrument' }), types(), keys(), foldHead(),
      screen.getByRole('button', { name: 'Play mode' }), preview(),
    ];
    order.slice(1).forEach((el, k) => expect(follows(order[k], el)).toBe(true));
    expect(foldHead()).toHaveTextContent('1 octave · up');
    expect(screen.queryByRole('button', { name: 'Fingering' })).toBeNull();
    // The frame shows "Scales"; the page's heading stays for screen readers.
    expect(screen.getByRole('heading', { level: 1, name: 'Scales with fingerings' }).className).toMatch(/srOnly/);
    // The rows swipe inside themselves.
    expect(types().className).toMatch(/swipe/);
    expect(keys().className).toMatch(/swipe/);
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
      const keyChip = this.closest('[aria-label="Key"]') !== null && this.getAttribute('aria-pressed') === 'true';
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
    fireEvent.click(chartHits()[2]);
    const sheet = await screen.findByRole('dialog', { name: 'E4 · fingering' });
    await user.click(within(sheet).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a change of key clears the picks, as on the desktop, and the Note sheet then opens on a note of the new scale', async () => {
    await renderScales();
    await user.click(within(keys()).getByRole('button', { name: 'F · sounds A♭' }));   // B♭4 has four fingerings
    fireEvent.click(chartHits()[3]);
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
    fireEvent.click(chartHits()[0]);
    const names = [...preview().querySelectorAll('[data-name]')].map(n => n.textContent);
    // The sheet's title is a note of the new scale.
    expect(await screen.findByRole('dialog', { name: new RegExp(`^(${names.join('|')}) · fingering$`) })).toBeInTheDocument();
  });

  it('Play mode is a button with the screen icon that opens Play mode', async () => {
    await renderScales();
    const button = screen.getByRole('button', { name: 'Play mode' });
    expect([...button.querySelectorAll('path')].map(p => p.getAttribute('d'))).toEqual(['M4 4h16v11H4z', 'M12 15v5', 'M8 20h8']);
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

  it('shows the heading, has a Fingering button, and the rows wrap', async () => {
    await renderScales();
    expect(screen.getByRole('heading', { level: 1, name: 'Scales with fingerings' }).className).not.toMatch(/srOnly/);
    expect(screen.getByRole('button', { name: 'Fingering' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play mode' })).toBeInTheDocument();
    expect(types().className).not.toMatch(/swipe/);
    expect(keys().className).not.toMatch(/swipe/);
  });

  it('a tap on a chart opens the Fingering panel beside the preview', async () => {
    await renderScales();
    fireEvent.click(chartHits()[2]);
    const panel = await screen.findByRole('complementary', { name: 'Fingering' });
    expect(within(panel).getByText('note 3 of 8')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Share and more holds Save as PDF and Print', async () => {
    await renderScales();
    await user.click(screen.getByRole('button', { name: 'More' }));
    const menu = screen.getByRole('dialog');
    expect(within(menu).getByRole('button', { name: 'Save as PDF' })).toBeInTheDocument();
    expect(within(menu).getByRole('button', { name: 'Print' })).toBeInTheDocument();
  });
});
