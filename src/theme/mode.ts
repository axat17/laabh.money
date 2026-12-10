// Light / dark: follows the device unless the person picks one (saved on this device by the MUI theme). Also reduced-motion.
import { useCallback, useSyncExternalStore } from 'react';
import { useColorScheme } from '@mui/material/styles';

export type Theme = 'light' | 'dark';
export type ThemeChoice = Theme | 'system';
export const THEME_KEY = 'perkpilot.theme';
const MOTION_Q = '(prefers-reduced-motion: reduce)';
const mq = (q: string) => (typeof window !== 'undefined' ? window.matchMedia?.(q) : undefined);

/** const [theme, toggle] = useTheme(); the theme in use right now. */
export function useTheme(): [Theme, () => void] {
  const { mode, systemMode, setMode } = useColorScheme();
  const theme: Theme = (mode === 'system' ? systemMode : mode) === 'dark' ? 'dark' : 'light';
  const toggle = useCallback(() => setMode(theme === 'dark' ? 'light' : 'dark'), [setMode, theme]);
  return [theme, toggle];
}
/** const [choice, setChoice] = useThemeChoice(); 'light' | 'dark' | 'system'. */
export function useThemeChoice(): [ThemeChoice, (c: ThemeChoice) => void] {
  const { mode, setMode } = useColorScheme();
  return [mode ?? 'system', useCallback((n: ThemeChoice) => setMode(n), [setMode])];
}
const motionSub = (cb: () => void) => { const m = mq(MOTION_Q); m?.addEventListener?.('change', cb); return () => m?.removeEventListener?.('change', cb); };
/** True when the device asks for less motion. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(motionSub, () => !!mq(MOTION_Q)?.matches, () => false);
}
