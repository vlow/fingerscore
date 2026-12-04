import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import BottomSheet from './BottomSheet';

function Host() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open</button>
      <BottomSheet title="Key" open={open} onClose={() => setOpen(false)}>
        <button type="button">Inside</button>
      </BottomSheet>
    </>
  );
}

const user = userEvent.setup();

it('renders nothing while closed', () => {
  render(<Host />);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('is a modal dialog named by its title, with a grabber and Done', async () => {
  render(<Host />);
  await user.click(screen.getByRole('button', { name: 'Open' }));
  const dialog = screen.getByRole('dialog', { name: 'Key' });
  expect(dialog).toHaveAttribute('aria-modal', 'true');
  expect(dialog.querySelector('[data-grabber]')).not.toBeNull();
  expect(dialog).toContainElement(document.activeElement as HTMLElement);
  await user.click(screen.getByRole('button', { name: 'Done' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
});

it('closes on Esc and on a tap on the scrim, and gives the focus back to the opener', async () => {
  render(<Host />);
  const opener = screen.getByRole('button', { name: 'Open' });
  await user.click(opener);
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(opener).toHaveFocus();
  await user.click(opener);
  await user.click(document.querySelector('[data-scrim]')!);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(opener).toHaveFocus();
});

it('keeps Tab inside the sheet', async () => {
  render(<Host />);
  await user.click(screen.getByRole('button', { name: 'Open' }));
  await user.tab();
  await user.tab();
  await user.tab();
  expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);
});
