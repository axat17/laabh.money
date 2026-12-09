// Build-time Supabase config. Both values are public by design (the anon key only works through row-level security).
// When either is missing, `authEnabled` is false: no sign-in UI, no client, no network — the app is local-only as before.
const env = import.meta.env as Record<string, string | undefined>;
export const SUPABASE_URL = (env.VITE_SUPABASE_URL ?? '').trim();
export const SUPABASE_ANON_KEY = (env.VITE_SUPABASE_ANON_KEY ?? '').trim();
export const authEnabled = !!(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Public website. Email links from the native apps open here (the app's own origin is not a web address). */
export const SITE_URL = 'https://perkpilot.app/';
/** localStorage key Supabase uses for the session. */
export const AUTH_STORAGE_KEY = 'perkpilot.auth';
/** Seconds before another verification / reset email can be requested. */
export const RESEND_COOLDOWN_S = 60;
/** Routes the UI should implement: shown after the email-verify link and the password-reset link. */
export const VERIFIED_ROUTE = '#/account/verified';
export const RESET_ROUTE = '#/account/reset';
