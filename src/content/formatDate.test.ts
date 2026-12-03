import { formatDate } from './formatDate';

it('formats an ISO date', () => {
  expect(formatDate('2026-11-24')).toBe('24 November 2026');
  expect(formatDate('2027-01-05')).toBe('5 January 2027');
});
