// Applies the light/dark choice to <html> (class "dark" + color-scheme). The tokens themselves live in src/styles/theme.css.
import { useEffect, type ReactNode } from 'react';
import { useTheme } from './mode';

export function AppTheme({ children }: { children: ReactNode }) {
  const [mode] = useTheme();
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', mode === 'dark');
    root.style.colorScheme = mode;
    root.style.background = '';
  }, [mode]);
  return <>{children}</>;
}
