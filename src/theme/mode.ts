// Light / dark: follows the device unless the person picks one (saved on this device). Ionic's own dark colors switch on with one class.
import { useCallback, useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';
export type ThemeChoice = Theme | 'system';
export const THEME_KEY = 'perkpilot.theme';
const MOTION_Q = '(prefers-reduced-motion: reduce)', DARK_Q = '(prefers-color-scheme: dark)';
const mq = (q: string) => (typeof window !== 'undefined' ? window.matchMedia?.(q) : undefined);

const read = (): ThemeChoice => { try { const v = localStorage.getItem(THEME_KEY); return v === 'light' || v === 'dark' ? v : 'system'; } catch { return 'system'; } };
let choice: ThemeChoice = typeof window === 'undefined' ? 'system' : read();
const subs = new Set<() => void>();
const current = (): Theme => (choice === 'system' ? (mq(DARK_Q)?.matches ? 'dark' : 'light') : choice);
export function applyTheme() {
  const dark = current() === 'dark', el = document.documentElement;
  el.classList.toggle('ion-palette-dark', dark); el.style.colorScheme = dark ? 'dark' : 'light'; el.style.background = '';
}
const changed = () => { applyTheme(); subs.forEach(f => f()); };
/** Call once at start-up. */
export function initTheme() { applyTheme(); mq(DARK_Q)?.addEventListener?.('change', changed); window.addEventListener('storage', e => { if (e.key === THEME_KEY) { choice = read(); changed(); } }); }
const setChoice = (c: ThemeChoice) => { choice = c; try { localStorage.setItem(THEME_KEY, c); } catch { /* storage blocked */ } changed(); };
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

/** const [theme, toggle] = useTheme(); the theme in use right now. */
export function useTheme(): [Theme, () => void] {
  const theme = useSyncExternalStore(sub, current, () => 'light' as const);
  return [theme, useCallback(() => setChoice(current() === 'dark' ? 'light' : 'dark'), [])];
}
/** const [choice, setChoice] = useThemeChoice(); 'light' | 'dark' | 'system'. */
export const useThemeChoice = (): [ThemeChoice, (c: ThemeChoice) => void] => [useSyncExternalStore(sub, () => choice, () => 'system' as const), setChoice];
const motionSub = (cb: () => void) => { const m = mq(MOTION_Q); m?.addEventListener?.('change', cb); return () => m?.removeEventListener?.('change', cb); };
/** True when the device asks for less motion. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(motionSub, () => !!mq(MOTION_Q)?.matches, () => false);
}
