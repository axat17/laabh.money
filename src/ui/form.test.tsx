// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { expect, it, vi } from 'vitest';
import { TextField } from './index';

function Form({ onDone }: { onDone: (v: { email: string }) => void }) {
  const { register, handleSubmit } = useForm({ defaultValues: { email: '' } });
  return <form onSubmit={handleSubmit(v => onDone(v))}><TextField label="Email" {...register('email')} /><button>Go</button></form>;
}

it('leaving a box keeps what was typed (sign-in and feedback forms)', async () => {
  const done = vi.fn();
  render(<Form onDone={done} />);
  const box = screen.getByRole('textbox');
  fireEvent.focus(box); fireEvent.input(box, { target: { value: 'me@example.com' } }); fireEvent.blur(box);
  fireEvent.click(screen.getByText('Go'));
  await waitFor(() => expect(done).toHaveBeenCalledWith({ email: 'me@example.com' }));
});
