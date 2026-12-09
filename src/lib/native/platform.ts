// Platform detection without importing @capacitor/core into the web bundle.
// The Capacitor native runtime injects `window.Capacitor` before our JS runs.

interface CapGlobal { isNativePlatform?: () => boolean; getPlatform?: () => string }
const cap = (): CapGlobal | undefined => (globalThis as { Capacitor?: CapGlobal }).Capacitor;

/** True only inside the iOS/Android app (Capacitor WebView). Always false on the website. */
export function isNative(): boolean {
  try { return !!cap()?.isNativePlatform?.(); } catch { return false; }
}
/** 'ios' | 'android' | 'web' */
export function platform(): 'ios' | 'android' | 'web' {
  const p = isNative() ? cap()?.getPlatform?.() : 'web';
  return p === 'ios' || p === 'android' ? p : 'web';
}
/** Custom URL scheme registered by the native app (reserved for future deep links; sign-in does not need it). */
export const APP_SCHEME = 'money.laabh.app';

