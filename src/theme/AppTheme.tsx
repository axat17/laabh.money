import type { ReactNode } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { theme } from './theme';

/** MUI theme (light / dark / follow the device). The choice is saved under perkpilot.theme. */
export function AppTheme({ children }: { children: ReactNode }) {
  return <ThemeProvider theme={theme} defaultMode="system" modeStorageKey="perkpilot.theme" disableTransitionOnChange><CssBaseline />{children}</ThemeProvider>;
}
