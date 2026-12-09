import { cleanAuthUrl, emailRedirect, parseAuthRedirect } from './url';
import { cooldownLeft, friendlyAuthError, normalizeEmail, normalizeTotp } from './errors';

describe('email link redirects', () => {
  it('reads a PKCE code and keeps the route', () => {
    expect(parseAuthRedirect('https://perkpilot.app/?code=abc#/account/verified')).toEqual({ kind: 'code', code: 'abc', route: '#/account/verified' });
    expect(parseAuthRedirect('https://axat17.github.io/laabh.money/?code=x1')).toMatchObject({ kind: 'code', code: 'x1', route: null });
  });
  it('reads implicit tokens and maps type to a route', () => {
    const r = parseAuthRedirect('https://perkpilot.app/#access_token=a&refresh_token=b&expires_in=3600&token_type=bearer&type=recovery');
    expect(r).toEqual({ kind: 'tokens', accessToken: 'a', refreshToken: 'b', type: 'recovery', route: '#/account/reset' });
    expect(parseAuthRedirect('https://perkpilot.app/#access_token=a&refresh_token=b&type=signup')).toMatchObject({ route: '#/account/verified' });
  });
  it('reads errors from query or fragment', () => {
    expect(parseAuthRedirect('https://perkpilot.app/?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired#/account/reset'))
      .toEqual({ kind: 'error', error: 'Email link is invalid or has expired', code: 'otp_expired', route: '#/account/reset' });
    expect(parseAuthRedirect('https://perkpilot.app/#error=server_error')).toMatchObject({ kind: 'error', error: 'server_error', route: null });
  });
  it('ignores normal app URLs', () => {
    expect(parseAuthRedirect('https://perkpilot.app/#/which-card')).toEqual({ kind: 'none' });
    expect(parseAuthRedirect('https://perkpilot.app/?w=1.abc#/')).toEqual({ kind: 'none' });
    expect(parseAuthRedirect('nope')).toEqual({ kind: 'none' });
  });
  it('cleans the URL, keeping other params and the route', () => {
    expect(cleanAuthUrl('https://perkpilot.app/?code=abc&w=1.x#/account/verified')).toBe('https://perkpilot.app/?w=1.x#/account/verified');
    expect(cleanAuthUrl('https://perkpilot.app/#access_token=a&refresh_token=b', '#/account/reset')).toBe('https://perkpilot.app/#/account/reset');
    expect(cleanAuthUrl('https://axat17.github.io/laabh.money/#error=x')).toBe('https://axat17.github.io/laabh.money/');
  });
  it('builds redirect targets for web (subpath safe) and native', () => {
    const gh = { origin: 'https://axat17.github.io', pathname: '/laabh.money/', protocol: 'https:', hostname: 'axat17.github.io' };
    expect(emailRedirect(gh, '#/account/reset', 'https://perkpilot.app/', false)).toBe('https://axat17.github.io/laabh.money/#/account/reset');
    expect(emailRedirect(gh, '#/account/reset', 'https://perkpilot.app/', true)).toBe('https://perkpilot.app/#/account/reset');
    expect(emailRedirect({ origin: 'capacitor://localhost', pathname: '/', protocol: 'capacitor:', hostname: 'localhost' }, '#/x', 'https://perkpilot.app/', false)).toBe('https://perkpilot.app/#/x');
  });
});

describe('auth helpers', () => {
  it('validates email and authenticator codes', () => {
    expect(normalizeEmail(' Me@Example.COM ')).toBe('me@example.com');
    for (const bad of ['', 'me', 'me@', '@x.com', 'a b@x.com', 'me@x', 'me@x..com']) expect(normalizeEmail(bad)).toBeNull();
    expect(normalizeTotp('123 456')).toBe('123456');
    expect(normalizeTotp('12345')).toBeNull();
  });
  it('counts down the resend cooldown', () => {
    expect(cooldownLeft(null, 1)).toBe(0);
    expect(cooldownLeft(1000, 1000 + 59_500)).toBe(1);
    expect(cooldownLeft(1000, 61_000)).toBe(0);
  });
  it('maps Supabase errors to plain words', () => {
    expect(friendlyAuthError({ status: 429, code: 'over_email_send_rate_limit' })).toMatch(/Too many tries/);
    expect(friendlyAuthError({ status: 400, code: 'invalid_credentials', message: 'Invalid login credentials' })).toBe('That email or password is not right.');
    expect(friendlyAuthError({ code: 'email_not_confirmed' })).toMatch(/confirm your email/);
    expect(friendlyAuthError({ code: 'weak_password' })).toMatch(/too easy/);
    expect(friendlyAuthError({ status: 422, message: 'Invalid TOTP code entered' }, 'mfa')).toMatch(/not right/);
    expect(friendlyAuthError(new TypeError('Failed to fetch'))).toMatch(/offline/);
    expect(friendlyAuthError({ message: '???' })).toBe('Something went wrong. Please try again.');
  });
});

import { normalizeSupabaseUrl } from './config';
describe('normalizeSupabaseUrl', () => {
  it('keeps only the origin', () => {
    expect(normalizeSupabaseUrl('https://abc.supabase.co/rest/v1/')).toBe('https://abc.supabase.co');
    expect(normalizeSupabaseUrl(' https://abc.supabase.co ')).toBe('https://abc.supabase.co');
    expect(normalizeSupabaseUrl('')).toBe('');
  });
});
