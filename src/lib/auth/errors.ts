// Supabase / network errors -> one plain sentence. Never includes the password.
import { RESEND_COOLDOWN_S } from './config';

export function cooldownLeft(lastSentAt: number | null, now: number, cooldownS = RESEND_COOLDOWN_S): number {
  if (!lastSentAt) return 0;
  return Math.max(0, Math.ceil((lastSentAt + cooldownS * 1000 - now) / 1000));
}
export function normalizeEmail(input: string): string | null {
  const e = input.trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) || e.includes('..')) return null;
  return e;
}
export const normalizeTotp = (input: string): string | null => { const c = input.replace(/[\s-]/g, ''); return /^\d{6}$/.test(c) ? c : null; };

interface ErrLike { message?: string; status?: number; code?: string }
export type AuthStep = 'signIn' | 'signUp' | 'reset' | 'update' | 'resend' | 'mfa' | 'other';
export function friendlyAuthError(e: unknown, step: AuthStep = 'other'): string {
  const o: ErrLike = e && typeof e === 'object' ? (e as ErrLike) : { message: String(e) };
  const code = (o.code ?? '').toLowerCase(), m = `${code} ${o.message ?? ''}`.toLowerCase();
  if (o.status === 429 || /rate.?limit|too many|over_email_send_rate|over_request_rate|for security purposes/.test(m))
    return 'Too many tries. Please wait a few minutes and try again.';
  if (/failed to fetch|networkerror|network request failed|load failed|fetch failed|offline/.test(m))
    return 'You seem to be offline. Check your internet and try again.';
  if (code === 'email_not_confirmed' || /email not confirmed/.test(m))
    return 'Please confirm your email first. Open the link we sent you (check spam too), or ask for a new one.';
  if (code === 'invalid_credentials' || /invalid login credentials/.test(m)) return 'That email or password is not right.';
  if (code === 'user_already_exists' || code === 'email_exists' || /already registered/.test(m)) return 'There is already an account with this email. Try signing in, or reset your password.';
  if (code === 'weak_password' || /password should|weak password|pwned/.test(m)) return 'That password is too easy to guess. Use 12+ characters with small and capital letters, a number and a symbol.';
  if (code === 'same_password' || /different from the old/.test(m)) return 'Your new password must be different from the old one.';
  if (code === 'signup_disabled' || /signups? not allowed/.test(m)) return 'New accounts are turned off right now.';
  if (code === 'email_address_invalid' || /invalid.*email|unable to validate email/.test(m)) return 'That email address does not look right.';
  if (/otp_expired|expired/.test(m)) return step === 'mfa' ? 'That code has expired. Use the newest code in your app.' : 'That link has expired. Ask for a new one.';
  if (step === 'mfa' && (/mfa|totp|invalid|challenge/.test(m) || o.status === 422)) return 'That code is not right. Use the newest 6-digit code in your authenticator app.';
  if (code === 'session_not_found' || code === 'refresh_token_not_found' || /jwt|session/.test(m)) return 'You were signed out. Please sign in again.';
  if (/error sending|smtp/.test(m)) return 'We could not send the email right now. Please try again later.';
  return 'Something went wrong. Please try again.';
}
