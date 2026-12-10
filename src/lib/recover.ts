/**
 * Recovery after an update: the offline copy can point at screen files that no longer exist. Clear the saved copies and
 * reload once (guarded so it can never loop). Your cards and settings are in localStorage and are not touched.
 */
const KEY = 'perkpilot.reloaded';
export async function freshReload(force = false): Promise<void> {
  try {
    if (!force && sessionStorage.getItem(KEY)) return;
    sessionStorage.setItem(KEY, String(Date.now()));
    if ('caches' in window) await Promise.all((await caches.keys()).map(k => caches.delete(k)));
    if ('serviceWorker' in navigator) await Promise.all((await navigator.serviceWorker.getRegistrations()).map(r => r.unregister()));
  } catch { /* reload anyway */ }
  location.reload();
}
