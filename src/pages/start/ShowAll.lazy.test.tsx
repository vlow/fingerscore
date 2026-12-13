import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { StartParts } from './startParts';
import TouchStart, { showAllModule } from './TouchStart';

it('says Loading… while Show all loads', async () => {
  // Show all's chunk has not arrived yet.
  vi.spyOn(showAllModule, 'load').mockReturnValue(new Promise(() => {}));
  render(
    <MemoryRouter initialEntries={['/?view=all']}>
      <TouchStart parts={{ libraryVersion: 0 } as StartParts} phone />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('status')).toHaveTextContent('Loading…');
  expect(showAllModule.load).toHaveBeenCalled();
});
