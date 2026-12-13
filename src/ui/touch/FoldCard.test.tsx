import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import FoldCard from './FoldCard';

const user = userEvent.setup();
const head = () => document.querySelector('summary')!;
const card = () => document.querySelector('details')!;

function Folding({ initial = false, onToggle }: { initial?: boolean; onToggle?(open: boolean): void }) {
  const [open, setOpen] = useState(initial);
  return (
    <FoldCard title="Key" value="C major" note="every note fits" open={open} onToggle={o => { setOpen(o); onToggle?.(o); }}>
      <p>Inside</p>
    </FoldCard>
  );
}

it('shows the title, the value and the note on its heading line', () => {
  render(<Folding />);
  expect([...head().children].map(c => c.textContent)).toEqual(['Key', 'C major', 'every note fits']);
});

it('leaves out a missing value and note', () => {
  render(<FoldCard title="Settings" open={false} onToggle={() => {}}><p>Inside</p></FoldCard>);
  expect([...head().children].map(c => c.textContent)).toEqual(['Settings']);
});

it('marks a warning note apart from a plain one', () => {
  const { rerender } = render(<FoldCard title="Key" note="2 notes out of range" warn open={false} onToggle={() => {}}>x</FoldCard>);
  const warnClass = screen.getByText('2 notes out of range').className;
  rerender(<FoldCard title="Key" note="every note fits" open={false} onToggle={() => {}}>x</FoldCard>);
  expect(screen.getByText('every note fits').className).not.toBe(warnClass);
});

it('folds and unfolds from its heading line and reports the new state', async () => {
  const onToggle = vi.fn();
  render(<Folding onToggle={onToggle} />);
  expect(card()).not.toHaveAttribute('open');
  await user.click(head());
  expect(card()).toHaveAttribute('open');
  // A details element reports its toggle in a task of its own.
  await waitFor(() => expect(onToggle).toHaveBeenLastCalledWith(true));
  await user.click(head());
  expect(card()).not.toHaveAttribute('open');
  await waitFor(() => expect(onToggle).toHaveBeenLastCalledWith(false));
});

it('opens as its state says', () => {
  render(<Folding initial />);
  expect(card()).toHaveAttribute('open');
  expect(screen.getByText('Inside')).toBeInTheDocument();
});
