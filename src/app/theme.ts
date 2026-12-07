import { useCallback, useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';
const KEY = 'laabh.theme';
const subs = new Set<() => void>();
const mq = () => window.matchMedia?.('(prefers-color-scheme: dark)');
function current(): Theme {
  const forced = document.documentElement.dataset.theme;
  if (forced === 'light' || forced === 'dark') return forced;
  return mq()?.matches ? 'dark' : 'light';
}
function subscribe(cb: () => void) {
  subs.add(cb);
  const m = mq(); m?.addEventListener?.('change', cb);
  return () => { subs.delete(cb); m?.removeEventListener?.('change', cb); };
}
/** Force a theme (or null = follow the system). Saved on this device. */
export function setTheme(t: Theme | null) {
  const root = document.documentElement;
  if (t) root.dataset.theme = t; else delete root.dataset.theme;
  try { if (t) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY); } catch { /* private mode */ }
  subs.forEach(f => f());
}
/** const [theme, toggle] = useTheme(); */
export function useTheme(): [Theme, () => void] {
  const theme = useSyncExternalStore(subscribe, current, () => 'light' as Theme);
  const toggle = useCallback(() => setTheme(current() === 'dark' ? 'light' : 'dark'), []);
  return [theme, toggle];
}
