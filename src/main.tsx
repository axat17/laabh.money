import { freshReload } from './lib/recover';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { DataProvider } from './lib/data';
import App from './App';
import { initAuth } from './lib/auth/auth';
import { initSync } from './lib/sync';
import { initAnalytics } from './lib/analytics';
import { migrateLegacyKeys } from './lib/store';
import { NativeBridge } from './lib/native/NativeBridge';
import { isNative } from './lib/native/platform';
import { setupIonicReact } from '@ionic/react';
import { initTheme } from './theme/mode';
import '@ionic/react/css/core.css';
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';
import '@ionic/react/css/padding.css';
import '@ionic/react/css/text-alignment.css';
import '@ionic/react/css/text-transformation.css';
import '@ionic/react/css/palettes/dark.class.css';
import './ui/ui.css';

// Laabh → PerkPilot: move old "laabh.*" saved data (cards, theme, tool choices) to the new keys before anything reads them.
try { migrateLegacyKeys(window.localStorage); } catch { /* storage blocked */ }
// The iOS look everywhere, on every device.
setupIonicReact({ mode: 'ios' });
initTheme();
// Account sync (no-op unless VITE_SUPABASE_URL/ANON_KEY were set at build time). Sync starts tracking edits before render.
initSync();
initAnalytics();
void initAuth();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <DataProvider>
        <App />
        <NativeBridge />
      </DataProvider>
    </HashRouter>
  </StrictMode>,
);

// A screen file that no longer exists (stale offline copy after an update): clear saved copies and reload once.
window.addEventListener('vite:preloadError', e => { e.preventDefault(); void freshReload(); });

// Offline support (production website builds only; see src/sw-template.js). The native apps ship the files locally.
if (import.meta.env.PROD && !isNative() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* offline support is optional */ }); });
}
