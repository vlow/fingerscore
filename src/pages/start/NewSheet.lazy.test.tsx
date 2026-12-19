import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { MemoryRouter } from 'react-router';
import type { ParsedSong } from '../../import/types';
import { LOAD_FAILED } from '../../shell/loadFailed';
import NewSheet, { choosePartModule } from './NewSheet';
import type { StartParts } from './startParts';

vi.mock('../../ui/importFile', async importOriginal => ({
  ...(await importOriginal<typeof import('../../ui/importFile')>()),
  readImportFile: async () => ({ kind: 'song', song: { file: 'two.mid', tracks: [] } }),
}));

/** Expected load failures: React reports them to the console and, in development, as window error events. */
function quietErrors() {
  const swallow = (e: ErrorEvent) => e.preventDefault();
  window.addEventListener('error', swallow);
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  return () => { window.removeEventListener('error', swallow); spy.mockRestore(); };
}

const parts = {
  prefs: { easyRegister: false, fewAccidentals: false }, error: null, setError: vi.fn(), acceptSong: vi.fn(),
  continueWith: (song: ParsedSong, opts?: { onChoose?(song: ParsedSong): void }) => opts?.onChoose?.(song),
} as unknown as StartParts;

it('says Loading… while Choose a part loads, and the reload notice in the sheet when it cannot', async () => {
  // Choose a part's chunk fails once the test lets it: a dropped connection.
  let fail = () => {};
  vi.spyOn(choosePartModule, 'load').mockReturnValue(new Promise((_, reject) => { fail = () => reject(new Error('offline')); }));
  render(
    <MemoryRouter>
      <NewSheet parts={parts} phone open onClose={() => {}} anchor={createRef()} />
    </MemoryRouter>,
  );
  await userEvent.setup().upload(screen.getByLabelText('Choose from Files'), new File(['x'], 'two.mid'));
  expect(await screen.findByRole('status')).toHaveTextContent('Loading…');

  const restore = quietErrors();
  fail();
  expect(await screen.findByRole('alert')).toHaveTextContent(LOAD_FAILED);
  expect(screen.getByRole('dialog', { name: /^(New sheet|Choose a part)$/ })).toBeInTheDocument();
  restore();
});
