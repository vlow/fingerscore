import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { repositoryUrl } from '../../content/repository';

/** A `width` × `height` viewport with a finger (coarse) or a mouse (fine) as the primary pointer. */
function viewport(width: number, height: number, coarse = true) {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', height);
  vi.stubGlobal('matchMedia', vi.fn((q: string) => ({
    matches: q === '(pointer: coarse)' && coarse,
    addEventListener: () => {},
    removeEventListener: () => {},
  })));
}

/**
 * The app at "/" with fresh modules: the shell keeps "entered" for the session in memory, so each test starts from a
 * new copy. Waits for the frame, the landing page and the home to arrive.
 */
async function renderHome() {
  vi.resetModules();
  const [{ default: App }, frames, start] = await Promise.all([
    import('../../shell/App'), import('../../shell/frame/frameModules'), import('../Start'),
  ]);
  render(<MemoryRouter initialEntries={['/']}><App /></MemoryRouter>);
  await act(async () => {
    await Promise.all([frames.phoneFrameModule.load(), frames.tabletFrameModule.load(), start.landingModule.load(), start.touchStartModule.load()]);
  });
  await screen.findAllByRole('heading', { level: 1 });
}

const HEADLINE = 'Learn to play any song with finger scores.';
const previews = () => [...document.querySelectorAll<HTMLElement>('[data-preview]')];

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('phone (390 × 844), nothing stored', () => {
  beforeEach(() => viewport(390, 844));

  it('shows the landing page: the headline is the one h1, no tab bar, no large title', async () => {
    await renderHome();
    expect(screen.getAllByRole('heading', { level: 1 }).map(h => h.textContent)).toEqual([HEADLINE]);
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
    expect(screen.queryByText('Sheets')).toBeNull();
    expect(screen.getByText('Free and open source. No account, no ads.')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual(['Pick your instrument', 'Import a song', 'Play it']);
    expect(screen.getByRole('button', { name: 'Open the app' })).toBeInTheDocument();
    // The footer links and theme stay at the end.
    expect(screen.getByRole('navigation', { name: 'Site' })).toBeInTheDocument();
  });

  it('draws the previews as pictures: hidden from screen readers, nothing to focus', async () => {
    await renderHome();
    const shown = previews();
    expect(shown).toHaveLength(3);
    for (const p of shown) {
      expect(p).toHaveAttribute('aria-hidden', 'true');
      expect(p.querySelector('a, button, input, select, textarea, [tabindex]')).toBeNull();
    }
    expect(shown[0]).toHaveTextContent('Saxophone');
    expect(shown[1]).toHaveTextContent('.musicxml');
  });

  it('shows View the source on GitHub, linking to the repository', async () => {
    await renderHome();
    expect(screen.getByRole('link', { name: 'View the source on GitHub' })).toHaveAttribute('href', repositoryUrl);
  });

  it('Open fingerscore opens the home on "/" and stores that the visitor entered', async () => {
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    await renderHome();
    await userEvent.click(screen.getByRole('button', { name: 'Open fingerscore' }));
    // The home starts at the top, with focus on its heading, not on <body>.
    expect(await screen.findByRole('heading', { level: 1, name: 'Sheets' })).toHaveFocus();
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    expect(screen.queryByText(HEADLINE)).toBeNull();
    expect(localStorage.getItem('fingerscore.entered')).toBe('1');
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  });

  it('Open the app does the same', async () => {
    vi.stubGlobal('scrollTo', vi.fn());
    await renderHome();
    await userEvent.click(screen.getByRole('button', { name: 'Open the app' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Sheets' })).toHaveFocus();
    expect(localStorage.getItem('fingerscore.entered')).toBe('1');
  });
});

it('the landing page starts loading the home, so Open does not wait for it', async () => {
  viewport(390, 844);
  vi.resetModules();
  const [{ default: App }, frames, start] = await Promise.all([
    import('../../shell/App'), import('../../shell/frame/frameModules'), import('../Start'),
  ]);
  render(<MemoryRouter initialEntries={['/']}><App /></MemoryRouter>);
  await act(async () => { await Promise.all([frames.phoneFrameModule.load(), start.landingModule.load()]); });
  await screen.findByRole('heading', { level: 1, name: HEADLINE });
  await waitFor(() => expect(start.touchStartModule.peek()).not.toBeNull());
});

it('a saved sheet shows the home, not the landing page', async () => {
  viewport(390, 844);
  localStorage.setItem('fingerscore.library.v1', JSON.stringify([{ id: 'a' }]));
  await renderHome();
  expect(screen.queryByText(HEADLINE)).toBeNull();
  expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
});

describe.each([['landscape', 1180, 820], ['portrait', 820, 1180]])('tablet in %s', (_, width, height) => {
  beforeEach(() => viewport(width, height));

  it('shows the top bar with Source and Open fingerscore, and the GitHub button', async () => {
    await renderHome();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(HEADLINE);
    expect(screen.getByRole('link', { name: 'Source' })).toHaveAttribute('href', repositoryUrl);
    expect(screen.getByRole('link', { name: 'View the source on GitHub' })).toHaveAttribute('href', repositoryUrl);
    expect(screen.getAllByRole('button', { name: 'Open fingerscore' }).length).toBeGreaterThan(0);
    // The hero's Play mode sheet joins the three step pictures.
    expect(previews()).toHaveLength(4);
    for (const p of previews()) expect(p).toHaveAttribute('aria-hidden', 'true');
  });

  it('Open fingerscore in the top bar opens the home', async () => {
    await renderHome();
    // The top bar's comes first.
    await userEvent.click(screen.getAllByRole('button', { name: 'Open fingerscore' })[0]);
    expect(await screen.findByRole('heading', { level: 1, name: 'Sheets' })).toBeInTheDocument();
    expect(localStorage.getItem('fingerscore.entered')).toBe('1');
  });
});

it('the desktop never shows the landing page', async () => {
  viewport(1300, 900, false);
  await renderHome();
  expect(screen.queryByText(HEADLINE)).toBeNull();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Sheet music with fingering charts for woodwinds');
});
