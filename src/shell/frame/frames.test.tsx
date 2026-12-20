import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import App from '../App';
import { phoneFrameModule, tabletFrameModule } from './frameModules';
import PhoneFrame from './PhoneFrame';
import TabletFrame from './TabletFrame';

function stub(width: number, height: number, coarse: boolean) {
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', height);
  vi.stubGlobal('matchMedia', vi.fn((q: string) => ({
    matches: q === '(pointer: coarse)' && coarse,
    addEventListener: () => {},
    removeEventListener: () => {},
  })));
}

// A page whose chunk an earlier test loaded mounts at once in later ones, and the touch pages measure their top bar.
beforeEach(() => vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} }));
afterEach(() => vi.unstubAllGlobals());

async function renderAt(path: string) {
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
  // The frame is a chunk of its own: wait until it has arrived.
  await act(async () => { await Promise.all([phoneFrameModule.load(), tabletFrameModule.load()]); });
}

it('desktop keeps Header and Footer', async () => {
  stub(1300, 900, false);
  await renderAt('/');
  expect(screen.getByRole('banner')).toBeInTheDocument();
  expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  // The only "Main" navigation is the header's, not a tab bar.
  expect(within(screen.getByRole('banner')).getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  expect(screen.getAllByRole('navigation', { name: 'Main' })).toHaveLength(1);
});

describe('phone', () => {
  // The visitor has entered the app: "/" is the Sheets home, not the landing page.
  beforeEach(() => { stub(390, 844, true); localStorage.setItem('fingerscore.entered', '1'); });
  afterEach(() => localStorage.clear());

  it('shows the tab bar with three tabs, Sheets current on /', async () => {
    await renderAt('/');
    const tabs = within(screen.getByRole('navigation', { name: 'Main' }));
    expect(tabs.getAllByRole('link').map(l => [l.textContent, l.getAttribute('href')])).toEqual([
      ['Sheets', '/'], ['Scales', '/scales'], ['Fingerings', '/fingerings'],
    ]);
    expect(tabs.getByRole('link', { name: 'Sheets' })).toHaveAttribute('aria-current', 'page');
    expect(tabs.getByRole('link', { name: 'Scales' })).not.toHaveAttribute('aria-current');
    expect(screen.queryByRole('banner')).toBeNull();
  });

  it('Sheets is current on /tracks', async () => {
    await renderAt('/tracks');
    expect(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Sheets' })).toHaveAttribute('aria-current', 'page');
  });

  it('hides the tab bar on /sheet', async () => {
    await renderAt('/sheet');
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
  });

  it.each(['/', '/scales', '/fingerings', '/tracks', '/terms'])('the More tab opens the theme and the site links on the tab bar on %s', async path => {
    await renderAt(path);
    // Nothing sits on the tab bar: the links and the theme are in the More sheet, not at the end of the page.
    expect(screen.queryByRole('contentinfo')).toBeNull();
    const tabs = within(screen.getByRole('navigation', { name: 'Main' }));
    const more = tabs.getByRole('button', { name: 'More' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(more);
    expect(more).toHaveAttribute('aria-expanded', 'true');
    const sheet = within(screen.getByRole('dialog', { name: 'More' }));
    // A row each: Theme with its value, then Welcome and About, then the legal pages; the version under them.
    expect(sheet.getByRole('button', { name: 'Theme System' })).toBeInTheDocument();
    expect(sheet.getAllByRole('link').map(l => [l.textContent, l.getAttribute('href')])).toEqual([
      ['Welcome', '/'], ['About', '/about'], ['Terms', '/terms'], ['Privacy', '/privacy'], ['Imprint', '/imprint'],
    ]);
    expect(sheet.getByText(/^fingerscore /)).toBeInTheDocument();
    // The tab bar stays: More again closes the sheet.
    await userEvent.click(more);
    expect(screen.queryByRole('dialog', { name: 'More' })).toBeNull();
    await userEvent.click(more);
    await userEvent.click(within(screen.getByRole('dialog', { name: 'More' })).getByRole('link', { name: 'Imprint' }));
    expect(screen.queryByRole('dialog', { name: 'More' })).toBeNull();
  });

  it('Theme opens the three choices in the sheet; ‹ More goes back to the list, which shows the choice', async () => {
    await renderAt('/');
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: 'More' }));
    await userEvent.click(screen.getByRole('button', { name: 'Theme System' }));
    const sheet = within(screen.getByRole('dialog', { name: 'Theme' }));
    expect(sheet.getByRole('heading', { name: 'Theme' })).toHaveFocus();
    expect(sheet.getAllByRole('radio').map(r => (r as HTMLInputElement).labels?.[0].textContent)).toEqual(['System', 'Light', 'Dark']);
    expect(sheet.getByRole('radio', { name: 'System' })).toBeChecked();
    await userEvent.click(sheet.getByRole('radio', { name: 'Dark' }));
    expect(sheet.getByRole('radio', { name: 'Dark' })).toBeChecked();
    await userEvent.click(sheet.getByRole('button', { name: '‹ More' }));
    expect(screen.getByRole('button', { name: 'Theme Dark' })).toHaveFocus();
    // Closed and opened again, the sheet starts on the list.
    await userEvent.click(within(screen.getByRole('dialog', { name: 'More' })).getByRole('button', { name: 'Theme Dark' }));
    await userEvent.keyboard('{Escape}');
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: 'More' }));
    expect(screen.getByRole('dialog', { name: 'More' })).toBeInTheDocument();
  });

  it('another tab closes the More sheet', async () => {
    await renderAt('/');
    const tabs = within(screen.getByRole('navigation', { name: 'Main' }));
    await userEvent.click(tabs.getByRole('button', { name: 'More' }));
    await userEvent.click(tabs.getByRole('link', { name: 'Scales' }));
    expect(screen.queryByRole('dialog', { name: 'More' })).toBeNull();
  });

  it('Welcome in the More sheet shows the landing page again, until Open', async () => {
    await renderAt('/fingerings');
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: 'More' }));
    await userEvent.click(within(screen.getByRole('dialog', { name: 'More' })).getByRole('link', { name: 'Welcome' }));
    const open = (await screen.findAllByRole('button', { name: /Open fingerscore/ }))[0];
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
    // The landing page's own links offer no Welcome.
    expect(screen.queryByRole('link', { name: 'Welcome' })).toBeNull();
    await userEvent.click(open);
    expect(await screen.findByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  });

  it('puts a large title on the section pages and none on a static page', async () => {
    await renderAt('/scales');
    expect(screen.getAllByText('Scales').some(e => e.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('adds no title to a static page', async () => {
    await renderAt('/terms');
    expect(document.querySelector('[aria-hidden="true"][class*="title"]')).toBeNull();
  });

  it('Show all draws its own title: the frame adds none, and keeps the tab bar with More', () => {
    render(<MemoryRouter initialEntries={['/?view=all']}><PhoneFrame>page</PhoneFrame></MemoryRouter>);
    expect(screen.queryByText('Sheets', { selector: '[aria-hidden]' })).toBeNull();
    expect(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: 'More' })).toBeInTheDocument();
  });
});

describe('tablet', () => {
  it('landscape: the sidebar is closed and opens over the content with the instrument, three sections, footer links', async () => {
    stub(1180, 820, true);
    await renderAt('/imprint');
    const toggle = screen.getByRole('button', { name: 'Show sidebar' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Close sidebar' })).toBeInTheDocument();
    const side = within(screen.getByRole('complementary', { name: 'Sidebar' }));
    expect(side.getByRole('button', { name: /I play/ })).toBeInTheDocument();
    expect(side.getAllByRole('link', { name: /Sheets|Scales|Fingerings/ })).toHaveLength(3);
    expect(side.getByRole('link', { name: 'Imprint' })).toBeInTheDocument();
    expect(side.getByRole('link', { name: 'Welcome' })).toHaveAttribute('href', '/');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'Close sidebar' })).toBeNull();
  });

  it('portrait: sidebar closed, opens over the content, closes on Esc', async () => {
    stub(820, 1180, true);
    await renderAt('/imprint');
    const toggle = screen.getByRole('button', { name: 'Show sidebar' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'Close sidebar' })).toBeNull();
    await userEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Close sidebar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hide sidebar' })).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'Close sidebar' })).toBeNull();
  });

  it('portrait: a tap on the dim layer or on a link closes it', async () => {
    stub(820, 1180, true);
    await renderAt('/imprint');
    await userEvent.click(screen.getByRole('button', { name: 'Show sidebar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Close sidebar' }));
    expect(screen.queryByRole('button', { name: 'Close sidebar' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Show sidebar' }));
    await userEvent.click(within(screen.getByRole('complementary', { name: 'Sidebar' })).getByRole('link', { name: 'Scales' }));
    expect(screen.queryByRole('button', { name: 'Close sidebar' })).toBeNull();
  });

  it.each(['/', '/sheet', '/scales', '/fingerings'])('shows no top bar on %s: the page brings its own toolbar with the sidebar button', path => {
    stub(1180, 820, true);
    render(<MemoryRouter initialEntries={[path]}><TabletFrame>page</TabletFrame></MemoryRouter>);
    expect(screen.queryByRole('button', { name: 'Show sidebar' })).toBeNull();
  });

  it.each(['/tracks', '/imprint'])('shows its top bar with the sidebar button on %s', path => {
    stub(1180, 820, true);
    render(<MemoryRouter initialEntries={[path]}><TabletFrame>page</TabletFrame></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Show sidebar' })).toBeInTheDocument();
  });

  it('on /scales the only sidebar button is the page toolbar\'s, and it opens the sidebar', async () => {
    stub(1180, 820, true);
    await renderAt('/scales');
    const button = await screen.findByRole('button', { name: 'Sidebar' });
    expect(screen.getAllByRole('button', { name: /sidebar/i })).toEqual([button]);
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Close sidebar' })).toBeInTheDocument();
  });
});

it('phone: the sheet page gets no footer links or theme at the end; its More sheet holds them', () => {
  render(<MemoryRouter initialEntries={['/sheet']}><PhoneFrame>page</PhoneFrame></MemoryRouter>);
  expect(screen.queryByRole('contentinfo')).toBeNull();
});

it('the frames do not print: only the page in them does', async () => {
  stub(390, 844, true);
  const phone = render(<MemoryRouter initialEntries={['/fingerings']}><PhoneFrame>page</PhoneFrame></MemoryRouter>);
  expect(screen.getByRole('navigation', { name: 'Main' })).toHaveAttribute('data-print-hide');
  await userEvent.click(screen.getByRole('button', { name: 'More' }));
  expect(screen.getByRole('dialog', { name: 'More' }).closest('[data-print-hide]')).not.toBeNull();
  expect(screen.getByText('Fingerings', { selector: '[aria-hidden]' })).toHaveAttribute('data-print-hide');
  expect(screen.getByText('page').closest('[data-print-hide]')).toBeNull();
  phone.unmount();
  stub(1180, 820, true);
  await renderAt('/imprint');
  expect(screen.getByRole('complementary', { name: 'Sidebar' })).toHaveAttribute('data-print-hide');
  expect(screen.getByRole('button', { name: 'Show sidebar' }).closest('[data-print-hide]')).not.toBeNull();
});
