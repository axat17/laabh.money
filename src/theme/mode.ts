// Light / dark: follows the device unless the person picks one (saved on this device). Also reduced-motion.
import { useCallback, useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';
export type ThemeChoice = Theme | 'system';
export const THEME_KEY = 'perkpilot.theme';
const subs = new Set<() => void>();
const mq = (q: string) => (typeof window !== 'undefined' ? window.matchMedia?.(q) : undefined);
const DARK_Q = '(prefers-color-scheme: dark)';
const MOTION_Q = '(prefers-reduced-motion: reduce)';

function forced(): Theme | null {
  const f = typeof document !== 'undefined' ? document.documentElement.dataset.theme : undefined;
  return f === 'light' || f === 'dark' ? f : null;
}
function current(): Theme { return forced() ?? (mq(DARK_Q)?.matches ? 'dark' : 'light'); }
function choice(): ThemeChoice { return forced() ?? 'system'; }
function subscribe(cb: () => void) {
  subs.add(cb);
  const m = mq(DARK_Q); m?.addEventListener?.('change', cb);
  return () => { subs.delete(cb); m?.removeEventListener?.('change', cb); };
}
/** Force a theme (or null = follow the device). Saved on this device. */
export function setTheme(t: Theme | null) {
  const root = document.documentElement;
  if (t) root.dataset.theme = t; else delete root.dataset.theme;
  root.classList.toggle('dark', (t ?? (mq(DARK_Q)?.matches ? 'dark' : 'light')) === 'dark');
  try { if (t) localStorage.setItem(THEME_KEY, t); else localStorage.removeItem(THEME_KEY); } catch { /* private mode */ }
  subs.forEach(f => f());
}
/** const [theme, toggle] = useTheme(); — the theme in use right now. */
export function useTheme(): [Theme, () => void] {
  const theme = useSyncExternalStore(subscribe, current, () => 'light' as Theme);
  const toggle = useCallback(() => setTheme(current() === 'dark' ? 'light' : 'dark'), []);
  return [theme, toggle];
}
/** const [choice, setChoice] = useThemeChoice(); — 'light' | 'dark' | 'system' (for a Segmented control). */
export function useThemeChoice(): [ThemeChoice, (c: ThemeChoice) => void] {
  const c = useSyncExternalStore(subscribe, choice, () => 'system' as ThemeChoice);
  return [c, useCallback((n: ThemeChoice) => setTheme(n === 'system' ? null : n), [])];
}
const motionSub = (cb: () => void) => { const m = mq(MOTION_Q); m?.addEventListener?.('change', cb); return () => m?.removeEventListener?.('change', cb); };
/** True when the device asks for less motion. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(motionSub, () => !!mq(MOTION_Q)?.matches, () => false);
}
