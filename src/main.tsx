import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { DataProvider } from './lib/data';
import App from './App';
import { initAuth } from './lib/auth/auth';
import { initSync } from './lib/sync';
import { NativeBridge } from './lib/native/NativeBridge';
import { isNative } from './lib/native/platform';
import './styles/index.css';

// Account sync (no-op unless VITE_SUPABASE_URL/ANON_KEY were set at build time). Sync starts tracking edits before render.
initSync();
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

// Offline support (production website builds only; see src/sw-template.js). The native apps ship the files locally.
if (import.meta.env.PROD && !isNative() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* offline support is optional */ }); });
}
