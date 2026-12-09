import { vi } from 'vitest';

const session = (id = 'u1', confirmed = true) => ({ user: { id, email: 'me@x.com', email_confirmed_at: confirmed ? '2026-01-01' : null } });
const fake = {
  auth: {
    onAuthStateChange: vi.fn(),
    signUp: vi.fn(async (_a?: unknown) => ({ data: { session: null, user: session().user }, error: null as unknown })),
    signInWithPassword: vi.fn(async (_a?: unknown) => ({ data: { session: session() }, error: null as unknown })),
    resetPasswordForEmail: vi.fn(async (_e?: string, _o?: unknown) => ({ error: null as unknown })),
    resend: vi.fn(async (_a?: unknown) => ({ error: null as unknown })),
    updateUser: vi.fn(async (_a?: unknown) => ({ error: null as unknown })),
    signOut: vi.fn(async (_a?: unknown) => ({ error: null })),
    getSession: vi.fn(async () => ({ data: { session: null } })),
    setSession: vi.fn(async (_a?: unknown) => ({ data: { session: session() }, error: null as unknown })),
    refreshSession: vi.fn(async () => ({})),
    mfa: {
      listFactors: vi.fn(async () => ({ data: { all: [] as unknown[] } })),
      getAuthenticatorAssuranceLevel: vi.fn(async () => ({ data: { currentLevel: 'aal1', nextLevel: 'aal1' } })),
      enroll: vi.fn(async (_a?: unknown) => ({ data: { id: 'f1', totp: { qr_code: 'data:image/svg+xml;utf-8,<svg/>', secret: 'S', uri: 'otpauth://x' } }, error: null as unknown })),
      challengeAndVerify: vi.fn(async (_a?: unknown) => ({ error: null as unknown })),
      unenroll: vi.fn(async (_a?: unknown) => ({ error: null as unknown })),
    },
  },
  rpc: vi.fn(async (_n?: string) => ({ error: null as unknown })),
};
vi.mock('./config', async orig => ({ ...(await orig<typeof import('./config')>()), authEnabled: true }));
vi.mock('./client', () => ({ getSupabase: async () => fake, hasStoredSession: () => false }));

const auth = await import('./auth');
const STRONG = 'Tulip-Rocket-92-Lamp';

beforeEach(() => auth._setAuthStateForTests({ user: null, error: null, notice: null, lastEmailAt: null, recovery: false, mfa: { enrolled: false, factors: [], needsChallenge: false } }));

describe('email + password auth', () => {
  it('sign-up checks email and password locally before calling Supabase', async () => {
    expect((await auth.signUp('nope', STRONG)).ok).toBe(false);
    const weak = await auth.signUp('me@x.com', 'password1');
    expect(weak.ok).toBe(false);
    expect(fake.auth.signUp).not.toHaveBeenCalled();
  });
  it('sign-up asks for email verification with a redirect back to the site', async () => {
    const r = await auth.signUp(' Me@X.com', STRONG);
    expect(r).toEqual({ ok: true, needsVerification: true });
    const arg = fake.auth.signUp.mock.calls[0][0] as { email: string; options: { emailRedirectTo: string } };
    expect(arg.email).toBe('me@x.com');
    expect(arg.options.emailRedirectTo).toMatch(/#\/account\/verified$/);
    expect(auth.getAuthState().notice).toMatch(/We sent a link/);
  });
  it('sign-in maps errors and reports when 2FA is needed', async () => {
    fake.auth.signInWithPassword.mockResolvedValueOnce({ data: { session: null } as never, error: { status: 400, code: 'invalid_credentials', message: 'Invalid login credentials' } });
    expect(await auth.signIn('me@x.com', 'whatever')).toEqual({ ok: false, error: 'That email or password is not right.' });
    fake.auth.mfa.listFactors.mockResolvedValueOnce({ data: { all: [{ id: 'f1', factor_type: 'totp', status: 'verified' }] } });
    fake.auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValueOnce({ data: { currentLevel: 'aal1', nextLevel: 'aal2' } });
    expect(await auth.signIn('me@x.com', STRONG)).toEqual({ ok: true, needsMfa: true });
    expect(auth.syncUserId()).toBeNull(); // sync waits for the second step
    expect(await auth.mfaChallengeAndVerify('123456')).toEqual({ ok: true });
    expect(fake.auth.mfa.challengeAndVerify).toHaveBeenLastCalledWith({ factorId: 'f1', code: '123456' });
    expect(auth.syncUserId()).toBe('u1');
  });
  it('reset + resend share a 60 s cooldown and never reveal whether the account exists', async () => {
    expect(await auth.sendPasswordReset('me@x.com')).toEqual({ ok: true });
    expect(fake.auth.resetPasswordForEmail.mock.calls[0][1]).toEqual({ redirectTo: expect.stringMatching(/#\/account\/reset$/) });
    expect(auth.getAuthState().notice).toMatch(/If me@x.com has a PerkPilot account/);
    const again = await auth.resendVerification('me@x.com');
    expect(again.ok).toBe(false);
    expect(fake.auth.resend).not.toHaveBeenCalled();
  });
  it('update password enforces the policy and ends recovery mode', async () => {
    auth._setAuthStateForTests({ user: { id: 'u1', email: 'me@x.com', emailVerified: true }, recovery: true });
    expect((await auth.updatePassword('short')).ok).toBe(false);
    expect(await auth.updatePassword(STRONG)).toEqual({ ok: true });
    expect(fake.auth.updateUser).toHaveBeenCalledWith({ password: STRONG });
    expect(auth.getAuthState().recovery).toBe(false);
  });
  it('2FA enroll returns the QR code; verify checks the code format first', async () => {
    auth._setAuthStateForTests({ user: { id: 'u1', email: 'me@x.com', emailVerified: true } });
    const e = await auth.mfaEnroll();
    expect(e).toMatchObject({ ok: true, factorId: 'f1', secret: 'S' });
    expect((await auth.mfaVerify('f1', '12')).ok).toBe(false);
    fake.auth.mfa.challengeAndVerify.mockResolvedValueOnce({ error: { status: 422, message: 'Invalid TOTP code entered' } });
    expect(await auth.mfaVerify('f1', '000000')).toEqual({ ok: false, error: expect.stringMatching(/not right/) });
    expect(await auth.mfaUnenroll('f1')).toEqual({ ok: true });
  });
  it('flushes before sign-out; delete calls the RPC', async () => {
    auth._setAuthStateForTests({ user: { id: 'u1', email: 'me@x.com', emailVerified: true } });
    const flush = vi.fn();
    const off = auth.onBeforeSignOut(flush);
    await auth.signOut();
    expect(flush).toHaveBeenCalled();
    expect(auth.getAuthState().user).toBeNull();
    off();
    auth._setAuthStateForTests({ user: { id: 'u1', email: null, emailVerified: true } });
    expect(await auth.deleteAccount()).toEqual({ ok: true });
    expect(fake.rpc).toHaveBeenCalledWith('delete_my_account');
    expect(auth.getAuthState().user).toBeNull();
  });
  it('handles the password-reset link: sets the session, cleans the URL, enters recovery', async () => {
    history.replaceState(null, '', '/?w=keep#access_token=AT&refresh_token=RT&expires_in=3600&type=recovery');
    await auth.initAuth();
    expect(fake.auth.setSession).toHaveBeenCalledWith({ access_token: 'AT', refresh_token: 'RT' });
    expect(location.search + location.hash).toBe('?w=keep#/account/reset');
    expect(auth.getAuthState()).toMatchObject({ recovery: true, loading: false, user: { id: 'u1' } });
  });
});
