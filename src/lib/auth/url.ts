// Pure helpers for the email links (verify sign-up, reset password). The app uses HashRouter, so:
//  - PKCE links come back as  <site>/?code=XYZ#/account/verified           (route kept, code in the query)
//  - implicit links come back as <site>/#access_token=..&refresh_token=..&type=recovery (route replaced)
//  - errors come back as ?error=..&error_description=.. and/or #error=..
// We support all three, then put the clean URL back with history.replaceState.
import { RESET_ROUTE, VERIFIED_ROUTE } from './config';

export type AuthRedirect =
  | { kind: 'none' }
  | { kind: 'code'; code: string; route: string | null }
  | { kind: 'tokens'; accessToken: string; refreshToken: string; type: string | null; route: string }
  | { kind: 'error'; error: string; code: string | null; route: string | null };

const routeOf = (hash: string) => (hash.startsWith('#/') ? hash : null);
export const routeForType = (type: string | null) => (type === 'recovery' ? RESET_ROUTE : VERIFIED_ROUTE);

export function parseAuthRedirect(href: string): AuthRedirect {
  let u: URL;
  try { u = new URL(href); } catch { return { kind: 'none' }; }
  const route = routeOf(u.hash);
  const frag = route ? new URLSearchParams() : new URLSearchParams(u.hash.slice(1));
  const q = u.searchParams;
  const err = q.get('error_description') || frag.get('error_description') || q.get('error') || frag.get('error');
  if (err) return { kind: 'error', error: err.replace(/\+/g, ' '), code: q.get('error_code') || frag.get('error_code'), route };
  const code = q.get('code');
  if (code) return { kind: 'code', code, route };
  const at = frag.get('access_token'), rt = frag.get('refresh_token');
  if (at && rt) { const type = frag.get('type'); return { kind: 'tokens', accessToken: at, refreshToken: rt, type, route: routeForType(type) }; }
  return { kind: 'none' };
}

const AUTH_KEYS = ['code', 'error', 'error_code', 'error_description', 'state', 'type'];
/** URL without auth params/tokens; `route` (e.g. "#/account/reset") replaces a non-route fragment. */
export function cleanAuthUrl(href: string, route?: string | null): string {
  let u: URL;
  try { u = new URL(href); } catch { return href; }
  for (const k of AUTH_KEYS) u.searchParams.delete(k);
  const search = u.searchParams.toString();
  const hash = route ?? routeOf(u.hash) ?? '';
  return `${u.origin}${u.pathname}${search ? `?${search}` : ''}${hash}`;
}

/** Where email links should land: this site (works on perkpilot.app and the GitHub Pages subpath), or the public
 *  website when running inside the native app (capacitor:// or https://localhost are not web addresses). */
export function emailRedirect(loc: { origin: string; pathname: string; protocol: string; hostname: string } | null, route: string, site: string, native: boolean): string {
  if (!loc || native || !/^https?:$/.test(loc.protocol)) return site + route;
  return loc.origin + loc.pathname + route;
}
