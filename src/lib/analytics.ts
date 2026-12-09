// Optional, cookieless visit counts (Cloudflare Web Analytics). Loaded ONLY when VITE_CF_ANALYTICS_TOKEN is set at build time,
// never in the native apps, and never when the browser sends Do Not Track or Global Privacy Control. No cookies, no ids.
import { isNative } from './native/platform';

export const CF_BEACON_SRC = 'https://static.cloudflareinsights.com/beacon.min.js';
type Nav = { doNotTrack?: string | null; globalPrivacyControl?: boolean } | undefined;

/** Pure decision, easy to test. */
export function shouldLoadAnalytics(token: string | undefined, nav: Nav, win?: { doNotTrack?: string | null }, native = false): boolean {
  if (!token || !/^[A-Za-z0-9]{16,64}$/.test(token.trim()) || native) return false;
  const dnt = nav?.doNotTrack ?? win?.doNotTrack;
  if (dnt === '1' || dnt === 'yes') return false;
  if (nav?.globalPrivacyControl === true) return false;
  return true;
}

export function initAnalytics(token: string | undefined = import.meta.env.VITE_CF_ANALYTICS_TOKEN as string | undefined): boolean {
  if (typeof document === 'undefined') return false;
  if (!shouldLoadAnalytics(token, navigator as Nav, window as { doNotTrack?: string | null }, isNative())) return false;
  if (document.querySelector(`script[src="${CF_BEACON_SRC}"]`)) return true;
  const s = document.createElement('script');
  s.defer = true; s.src = CF_BEACON_SRC;
  s.setAttribute('data-cf-beacon', JSON.stringify({ token: token!.trim(), spa: true }));
  document.head.appendChild(s);
  return true;
}
