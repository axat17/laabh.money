import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { RouteErrorBoundary } from './RouteErrorBoundary';

it('one broken page does not take the other pages down', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const Broken = () => { throw new Error('boom'); };
  const at = (path: string, page: React.ReactNode) => <MemoryRouter><RouteErrorBoundary at={path}>{page}</RouteErrorBoundary></MemoryRouter>;
  const { rerender } = render(at('/a', <p>Fine</p>));
  rerender(at('/b', <Broken />)); // moving to a broken page shows the message, without looping
  expect(screen.getByRole('alert')).toBeTruthy();
  rerender(at('/c', <p>Also fine</p>));
  expect(screen.getByText('Also fine')).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});
