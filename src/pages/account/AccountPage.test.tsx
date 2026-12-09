import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UseAuth } from '../../lib/auth';

const auth = vi.hoisted(() => ({ current: {} as Partial<UseAuth> }));
vi.mock('../../lib/auth', async orig => ({ ...(await orig<object>()), useAuth: () => auth.current }));
vi.mock('../../lib/sync', () => ({ useSync: () => ({ status: 'synced', lastSyncedAt: Date.now(), pending: false, error: null, enabled: true, syncNow: vi.fn() }) }));

import AccountPage, { DELETE_WORD, syncLine } from './AccountPage';

const ok = <T extends object>(x: T = {} as T) => vi.fn(async () => ({ ok: true as const, ...x }));
function base(over: Partial<UseAuth> = {}): Partial<UseAuth> {
  return {
    authEnabled: true, user: null, loading: false, busy: false, error: null, notice: null, recovery: false, lastEmailAt: null, emailVerified: false, resendIn: 0,
    signIn: ok({ needsMfa: false }), signUp: ok({ needsVerification: true }), sendPasswordReset: ok(), resendVerification: ok(), updatePassword: ok(),
    signOut: vi.fn(async () => {}), deleteAccount: ok(), clearMessages: vi.fn(),
    mfa: { enrolled: false, factors: [], needsChallenge: false, enroll: vi.fn(), verify: ok(), challengeAndVerify: ok(), unenroll: ok() } as never,
    ...over,
  };
}
const view = () => render(<MemoryRouter><AccountPage /></MemoryRouter>);
beforeEach(() => { auth.current = base(); });
afterEach(cleanup);

describe('AccountPage', () => {
  it('signs in with email and password', async () => {
    view();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.co' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'whatever-123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(auth.current.signIn).toHaveBeenCalledWith('a@b.co', 'whatever-123'));
  });
  it('sign-up needs a strong password and the Terms box; then shows "Check your email"', async () => {
    view();
    fireEvent.click(screen.getByRole('tab', { name: 'Create an account' }));
    fireEvent.change(screen.getAllByLabelText('Email').at(-1)!, { target: { value: 'pat@example.com' } });
    fireEvent.change(screen.getByLabelText('Choose a password'), { target: { value: 'short' } });
    expect(await screen.findByText(/Password strength: (Too weak|Weak)/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Create my account' }));
    expect(await screen.findByText('Please agree to continue.')).toBeTruthy();
    expect(auth.current.signUp).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Terms' }).getAttribute('href')).toBe('/terms');
    fireEvent.change(screen.getByLabelText('Choose a password'), { target: { value: 'Velvet-Harbor-93!' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create my account' }));
    await waitFor(() => expect(auth.current.signUp).toHaveBeenCalledWith('pat@example.com', 'Velvet-Harbor-93!'));
    expect(await screen.findByText('Check your email')).toBeTruthy();
  });
  it('resend waits for the countdown', async () => {
    auth.current = base({ resendIn: 42 });
    view();
    fireEvent.click(screen.getByRole('tab', { name: 'Create an account' }));
    fireEvent.change(screen.getAllByLabelText('Email').at(-1)!, { target: { value: 'pat@example.com' } });
    fireEvent.change(screen.getByLabelText('Choose a password'), { target: { value: 'Velvet-Harbor-93!' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create my account' }));
    const btn = await screen.findByRole('button', { name: 'Send again in 42s' });
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });
  it('signed in: shows email, sync, and deleting needs the typed word', async () => {
    auth.current = base({ user: { id: 'u', email: 'pat@example.com', emailVerified: true }, emailVerified: true });
    view();
    expect(screen.getByText('pat@example.com')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sync now' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Delete my account and data' }));
    const del = await screen.findByRole('button', { name: 'Delete forever' });
    expect((del as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(`Type “${DELETE_WORD}”`), { target: { value: 'DELETE' } });
    expect((del as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(del);
    await waitFor(() => expect(auth.current.deleteAccount).toHaveBeenCalled());
  });
  it('asks for the 6-digit code when two-step sign-in is on', () => {
    auth.current = base({ user: { id: 'u', email: 'a@b.co', emailVerified: true }, mfa: { ...base().mfa!, needsChallenge: true } });
    view();
    expect(screen.getByText('Type your 6-digit code')).toBeTruthy();
  });
  it('sync line is plain language', () => {
    expect(syncLine({ status: 'offline', lastSyncedAt: null, pending: true })).toMatch(/offline/);
    expect(syncLine({ status: 'synced', lastSyncedAt: 1000, pending: false }, 1000 + 5 * 60000)).toBe('Saved to your account 5 min ago.');
  });
});
