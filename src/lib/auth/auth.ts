// Auth state (framework-free singleton) + actions. React reads it through useAuth().
// Email + password with email verification, password reset by email, optional authenticator-app 2FA (TOTP).
// Everything is a no-op when `authEnabled` is false. We never log or store passwords; Supabase keeps only a bcrypt hash.
import type { Session, SupabaseClient, User } from '@supabase/supabase-js';
import { isNative } from '../native/platform';
import { RESET_ROUTE, SITE_URL, VERIFIED_ROUTE, authEnabled } from './config';
import { getSupabase, hasStoredSession } from './client';
import { cooldownLeft, friendlyAuthError, normalizeEmail, normalizeTotp, type AuthStep } from './errors';
import { cleanAuthUrl, emailRedirect, parseAuthRedirect } from './url';

export interface AuthUser { id: string; email: string | null; emailVerified: boolean }
export interface MfaFactor { id: string; friendlyName: string | null; status: 'verified' | 'unverified' }
export interface MfaState {
  /** A verified authenticator app is set up. */
  enrolled: boolean;
  factors: MfaFactor[];
  /** Signed in with the password but the 6-digit authenticator code is still needed (sync waits for it). */
  needsChallenge: boolean;
}
export interface AuthState {
  authEnabled: boolean;
  user: AuthUser | null;
  /** True while restoring a saved session / handling an email link at start-up. */
  loading: boolean;
  /** An action is in flight (disable buttons). */
  busy: boolean;
  /** Plain-language error for the last action. */
  error: string | null;
  /** Plain-language success note (e.g. "Email confirmed."). */
  notice: string | null;
  /** Opened the password-reset link: show "choose a new password" (call updatePassword). */
  recovery: boolean;
  /** When the last verification / reset email was requested (60 s cooldown). */
  lastEmailAt: number | null;
  mfa: MfaState;
}
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const NO_MFA: MfaState = { enrolled: false, factors: [], needsChallenge: false };
let state: AuthState = { authEnabled, user: null, loading: authEnabled, busy: false, error: null, notice: null, recovery: false, lastEmailAt: null, mfa: NO_MFA };
const listeners = new Set<() => void>();
const set = (patch: Partial<AuthState>) => { state = { ...state, ...patch }; listeners.forEach(l => l()); };

export const getAuthState = () => state;
export function subscribeAuth(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
/** The account id sync may use: signed in AND past the 2FA step. */
export const syncUserId = (s: AuthState = state): string | null => (s.user && !s.mfa.needsChallenge ? s.user.id : null);

const beforeSignOut = new Set<() => Promise<void> | void>();
/** Lets the sync engine flush pending changes before the session goes away. */
export function onBeforeSignOut(fn: () => Promise<void> | void) { beforeSignOut.add(fn); return () => { beforeSignOut.delete(fn); }; }

const toUser = (u: User | null | undefined): AuthUser | null => (u ? { id: u.id, email: u.email ?? null, emailVerified: !!u.email_confirmed_at } : null);
const fromSession = (s: Session | null) => toUser(s?.user);
const fail = (e: unknown, step: AuthStep): { ok: false; error: string } => {
  const error = typeof e === 'string' ? e : friendlyAuthError(e, step);
  set({ error, busy: false });
  return { ok: false, error };
};
const start = () => set({ busy: true, error: null, notice: null });

let wired = false;
async function client(): Promise<SupabaseClient> {
  const sb = await getSupabase();
  if (!sb) throw new Error('Sign-in is not set up.');
  if (!wired) {
    wired = true;
    // Don't await supabase calls inside this callback (supabase-js holds a lock while it runs) — defer them.
    sb.auth.onAuthStateChange((event, session) => {
      const user = fromSession(session);
      const patch: Partial<AuthState> = {};
      if (JSON.stringify(user) !== JSON.stringify(state.user)) patch.user = user;
      if (event === 'PASSWORD_RECOVERY') patch.recovery = true;
      if (event === 'SIGNED_OUT') { patch.recovery = false; patch.mfa = NO_MFA; }
      if (Object.keys(patch).length) set(patch);
      if (user && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'MFA_CHALLENGE_VERIFIED')) setTimeout(() => void refreshMfa(), 0);
    });
  }
  return sb;
}
const redirectTo = (route: string) => emailRedirect(typeof location === 'undefined' ? null : location, route, SITE_URL, isNative());

/** Re-read 2FA factors + assurance level (aal1 = password only, aal2 = password + authenticator code). */
export async function refreshMfa(): Promise<MfaState> {
  if (!authEnabled || !state.user) return state.mfa;
  try {
    const sb = await client();
    const [{ data: f }, { data: aal }] = await Promise.all([sb.auth.mfa.listFactors(), sb.auth.mfa.getAuthenticatorAssuranceLevel()]);
    const factors: MfaFactor[] = (f?.all ?? []).filter(x => x.factor_type === 'totp')
      .map(x => ({ id: x.id, friendlyName: x.friendly_name ?? null, status: x.status === 'verified' ? 'verified' : 'unverified' }));
    const mfa: MfaState = { enrolled: factors.some(x => x.status === 'verified'), factors, needsChallenge: aal?.nextLevel === 'aal2' && aal?.currentLevel !== 'aal2' };
    set({ mfa });
    return mfa;
  } catch { return state.mfa; }
}

let started: Promise<void> | null = null;
/** Call once at start-up: handles an email link (verify / reset), else restores a saved session. Loads supabase-js only if needed. */
export function initAuth(): Promise<void> {
  if (!authEnabled) return Promise.resolve();
  return (started ??= (async () => {
    try {
      const href = typeof location !== 'undefined' ? location.href : '';
      const r = parseAuthRedirect(href);
      if (r.kind !== 'none') {
        // Remove tokens / codes from the address bar and history right away.
        history.replaceState(history.state, '', cleanAuthUrl(href, r.route));
        const sb = await client();
        if (r.kind === 'error') {
          set({ error: r.code === 'otp_expired' || /expired/i.test(r.error) ? 'That link has expired or was already used. Ask for a new one.' : friendlyAuthError({ message: r.error }) });
        } else if (r.kind === 'tokens') {
          const { data, error } = await sb.auth.setSession({ access_token: r.accessToken, refresh_token: r.refreshToken });
          if (error) throw error;
          const recovery = r.type === 'recovery';
          set({ user: fromSession(data.session), recovery, notice: recovery ? 'Choose a new password.' : 'Email confirmed. You are signed in.' });
        } else {
          const { data, error } = await sb.auth.exchangeCodeForSession(r.code);
          if (error) {
            // PKCE codes only work in the browser that asked for them; the email itself is confirmed regardless.
            if (r.route === VERIFIED_ROUTE) set({ notice: 'Email confirmed. Please sign in.' });
            else throw error;
          } else {
            const recovery = (data as { redirectType?: string | null }).redirectType === 'recovery' || r.route === RESET_ROUTE;
            set({ user: fromSession(data.session), recovery, notice: recovery ? 'Choose a new password.' : 'Email confirmed. You are signed in.' });
          }
        }
      } else if (hasStoredSession()) {
        const sb = await client();
        const { data } = await sb.auth.getSession();
        set({ user: fromSession(data.session) });
      }
      if (state.user) await refreshMfa();
    } catch (e) { set({ error: friendlyAuthError(e) }); }
    finally { set({ loading: false }); }
  })());
}

async function strength(password: string, email: string | null) {
  const { checkPassword } = await import('./password');
  return checkPassword(password, email);
}

/** Create an account. Supabase emails a confirmation link; until it is opened, signIn returns "confirm your email". */
export async function signUp(emailInput: string, password: string): Promise<Result<{ needsVerification: boolean }>> {
  if (!authEnabled) return { ok: false, error: 'Sign-in is not set up.' };
  const email = normalizeEmail(emailInput);
  if (!email) return fail('That email address does not look right.', 'signUp');
  const pw = await strength(password, email);
  if (!pw.ok) return fail(pw.problems[0], 'signUp');
  start();
  try {
    const sb = await client();
    const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo(VERIFIED_ROUTE) } });
    if (error) return fail(error, 'signUp');
    const needsVerification = !data.session;
    set({ busy: false, lastEmailAt: needsVerification ? Date.now() : state.lastEmailAt, user: fromSession(data.session),
      notice: needsVerification ? `We sent a link to ${email}. Open it to confirm your email, then sign in.` : null });
    return { ok: true, needsVerification };
  } catch (e) { return fail(e, 'signUp'); }
}

/** Sign in. If 2FA is on, `mfa.needsChallenge` becomes true: ask for the authenticator code, then mfaChallengeAndVerify(code). */
export async function signIn(emailInput: string, password: string): Promise<Result<{ needsMfa: boolean }>> {
  if (!authEnabled) return { ok: false, error: 'Sign-in is not set up.' };
  const email = normalizeEmail(emailInput);
  if (!email) return fail('That email address does not look right.', 'signIn');
  if (!password) return fail('Type your password.', 'signIn');
  start();
  try {
    const sb = await client();
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return fail(error, 'signIn');
    set({ user: fromSession(data.session) });
    const mfa = await refreshMfa();
    set({ busy: false });
    return { ok: true, needsMfa: mfa.needsChallenge };
  } catch (e) { return fail(e, 'signIn'); }
}

function cooldown(): string | null {
  const wait = cooldownLeft(state.lastEmailAt, Date.now());
  return wait > 0 ? `Please wait ${wait} seconds before asking for another email.` : null;
}

/** Email a password-reset link. Always answers the same way, so nobody can test which emails have accounts. */
export async function sendPasswordReset(emailInput: string): Promise<Result> {
  if (!authEnabled) return { ok: false, error: 'Sign-in is not set up.' };
  const email = normalizeEmail(emailInput);
  if (!email) return fail('That email address does not look right.', 'reset');
  const wait = cooldown(); if (wait) return fail(wait, 'reset');
  start();
  try {
    const sb = await client();
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redirectTo(RESET_ROUTE) });
    if (error) return fail(error, 'reset');
    set({ busy: false, lastEmailAt: Date.now(), notice: `If ${email} has a PerkPilot account, we sent it a link to choose a new password.` });
    return { ok: true };
  } catch (e) { return fail(e, 'reset'); }
}

/** Send the confirmation email again. */
export async function resendVerification(emailInput: string): Promise<Result> {
  if (!authEnabled) return { ok: false, error: 'Sign-in is not set up.' };
  const email = normalizeEmail(emailInput);
  if (!email) return fail('That email address does not look right.', 'resend');
  const wait = cooldown(); if (wait) return fail(wait, 'resend');
  start();
  try {
    const sb = await client();
    const { error } = await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: redirectTo(VERIFIED_ROUTE) } });
    if (error) return fail(error, 'resend');
    set({ busy: false, lastEmailAt: Date.now(), notice: `We sent a new link to ${email}.` });
    return { ok: true };
  } catch (e) { return fail(e, 'resend'); }
}

/** Set a new password (signed in, or after opening the reset link). */
export async function updatePassword(newPassword: string): Promise<Result> {
  if (!authEnabled || !state.user) return { ok: false, error: 'Please sign in first.' };
  const pw = await strength(newPassword, state.user.email);
  if (!pw.ok) return fail(pw.problems[0], 'update');
  start();
  try {
    const sb = await client();
    const { error } = await sb.auth.updateUser({ password: newPassword });
    if (error) return fail(error, 'update');
    set({ busy: false, recovery: false, notice: 'Your password is changed.' });
    return { ok: true };
  } catch (e) { return fail(e, 'update'); }
}

// ---------- optional 2FA (authenticator app, TOTP) ----------
export interface MfaEnrollment { factorId: string; /** data:image/svg+xml QR code to show */ qrSvg: string; /** for manual entry */ secret: string; uri: string }

/** Step 1 of turning on 2FA: get a QR code. Then mfaVerify(factorId, code) with the first code from the app. */
export async function mfaEnroll(): Promise<Result<MfaEnrollment>> {
  if (!authEnabled || !state.user) return { ok: false, error: 'Please sign in first.' };
  start();
  try {
    const sb = await client();
    // Clean up half-finished set-ups so the friendly name stays unique.
    for (const f of state.mfa.factors.filter(x => x.status === 'unverified')) await sb.auth.mfa.unenroll({ factorId: f.id }).catch(() => undefined);
    const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Authenticator app ${new Date().toISOString().slice(0, 10)}`, issuer: 'PerkPilot' });
    if (error) return fail(error, 'mfa');
    set({ busy: false });
    return { ok: true, factorId: data.id, qrSvg: data.totp.qr_code, secret: data.totp.secret, uri: data.totp.uri };
  } catch (e) { return fail(e, 'mfa'); }
}
/** Step 2 of turning on 2FA (also works for any factor): check a 6-digit code. */
export async function mfaVerify(factorId: string, codeInput: string): Promise<Result> {
  if (!authEnabled || !state.user) return { ok: false, error: 'Please sign in first.' };
  const code = normalizeTotp(codeInput);
  if (!code) return fail('The code is 6 numbers from your authenticator app.', 'mfa');
  start();
  try {
    const sb = await client();
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
    if (error) return fail(error, 'mfa');
    await refreshMfa();
    set({ busy: false, notice: 'Two-step sign-in is on.' });
    return { ok: true };
  } catch (e) { return fail(e, 'mfa'); }
}
/** At sign-in, when mfa.needsChallenge: check the authenticator code against the verified factor. */
export async function mfaChallengeAndVerify(codeInput: string): Promise<Result> {
  const f = state.mfa.factors.find(x => x.status === 'verified');
  if (!f) return { ok: false, error: 'Two-step sign-in is not set up.' };
  const r = await mfaVerify(f.id, codeInput);
  if (r.ok) set({ notice: null });
  return r;
}
/** Turn 2FA off (needs a recent authenticator code, i.e. aal2). */
export async function mfaUnenroll(factorId: string): Promise<Result> {
  if (!authEnabled || !state.user) return { ok: false, error: 'Please sign in first.' };
  start();
  try {
    const sb = await client();
    const { error } = await sb.auth.mfa.unenroll({ factorId });
    if (error) return fail(error, 'mfa');
    await sb.auth.refreshSession().catch(() => undefined);
    await refreshMfa();
    set({ busy: false, notice: 'Two-step sign-in is off.' });
    return { ok: true };
  } catch (e) { return fail(e, 'mfa'); }
}

// ---------- sign out / delete ----------
async function runBeforeSignOut() {
  for (const fn of beforeSignOut) { try { await fn(); } catch { /* best effort */ } }
}
/** Signs out on this device only. Local wallet data stays on the device. */
export async function signOut(): Promise<void> {
  if (!authEnabled || !state.user) return;
  await runBeforeSignOut();
  try { const sb = await client(); await sb.auth.signOut({ scope: 'local' }); } catch { /* local sign-out still happens below */ }
  set({ user: null, recovery: false, mfa: NO_MFA, notice: null, error: null });
}
/** Deletes the synced wallet row and the account (supabase/schema.sql: delete_my_account). Local data stays. */
export async function deleteAccount(): Promise<Result> {
  if (!authEnabled || !state.user) return { ok: false, error: 'You are not signed in.' };
  start();
  try {
    const sb = await client();
    const { error } = await sb.rpc('delete_my_account');
    if (error) return fail(error, 'other');
    set({ user: null, busy: false, mfa: NO_MFA, recovery: false, notice: 'Your account and synced data are deleted.' }); // stops sync first
    await sb.auth.signOut({ scope: 'local' }).catch(() => undefined);
    return { ok: true };
  } catch (e) { return fail(e, 'other'); }
}

export const clearAuthMessages = () => set({ error: null, notice: null });
/** Test hook. */
export function _setAuthStateForTests(s: Partial<AuthState>) { set(s); }
