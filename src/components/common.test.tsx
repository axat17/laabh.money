import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from './common';

function Fire({ onUndo }: { onUndo: () => void }) {
  const toast = useToast();
  return <button onClick={() => toast({ text: 'Added Amex Gold', action: { label: 'Undo', onClick: onUndo } })}>go</button>;
}

describe('toasts', () => {
  it('shows the message and runs Undo', async () => {
    const undo = vi.fn();
    render(<MemoryRouter><ToastProvider><Fire onUndo={undo} /></ToastProvider></MemoryRouter>);
    fireEvent.click(screen.getByText('go'));
    expect(await screen.findByText('Added Amex Gold')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(undo).toHaveBeenCalledOnce();
  });
});
