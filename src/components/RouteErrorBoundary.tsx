import { Component, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { freshReload } from '../lib/recover';

/** Shows a plain "reload" message instead of a blank page if a screen fails to load (for example after an update). */
export class RouteErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) {
    if (/Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(String((error as Error)?.message ?? error))) void freshReload();
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Stack spacing={2} sx={{ p: 2, maxWidth: 560 }}>
        <Alert severity="warning" role="alert">This page didn’t load. That usually happens right after an update. Reload to get the latest version.</Alert>
        <Button variant="contained" onClick={() => void freshReload(true)} sx={{ alignSelf: 'flex-start' }}>Reload</Button>
      </Stack>
    );
  }
}
