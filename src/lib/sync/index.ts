// App-wide sync singleton: wires the engine to the wallet store and to auth. Call initSync() once at start-up.
import { useMemo, useSyncExternalStore } from 'react';
import { authEnabled } from '../auth/config';
import { onBeforeSignOut, subscribeAuth, syncUserId } from '../auth/auth';
import { getWalletStore } from '../useWallet';
import { createSyncEngine, type SyncEngine, type SyncSnapshot, type SyncStatus } from './engine';
import { supabaseRemote } from './supabaseRemote';

export { merge, type Stamped, type FieldTimes } from './merge';
export type { SyncStatus, SyncSnapshot } from './engine';

let engine: SyncEngine | null = null;
const DISABLED: SyncSnapshot = { status: 'disabled', lastSyncedAt: null, error: null, pending: false };

export function initSync(): void {
  if (!authEnabled || engine || typeof window === 'undefined') return;
  let storage: Storage | null = null;
  try { storage = window.localStorage; } catch { /* private mode */ }
  const e = (engine = createSyncEngine({ store: getWalletStore(), remote: supabaseRemote, storage }));
  const follow = () => e.setUser(syncUserId()); // only once fully signed in (password + 2FA code if enabled)
  subscribeAuth(follow);
  follow();
  onBeforeSignOut(() => e.flush());
  window.addEventListener('online', () => e.maybePull(0));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') e.maybePull(); });
  window.addEventListener('focus', () => e.maybePull());
}

const noop = () => () => {};
export interface UseSync extends SyncSnapshot { enabled: boolean; syncNow: () => Promise<void> }
/**
 * Sync status for the UI.
 *   const { enabled, status, lastSyncedAt, pending, error, syncNow } = useSync();
 * status: 'disabled' (no Supabase config) | 'idle' (signed out) | 'syncing' | 'synced' | 'offline' | 'error'
 */
export function useSync(): UseSync {
  const e = engine;
  const snap = useSyncExternalStore(e ? e.subscribe : noop, e ? e.getSnapshot : () => DISABLED, e ? e.getSnapshot : () => DISABLED);
  const syncNow = useMemo(() => () => (e ? e.syncNow() : Promise.resolve()), [e]);
  return { ...snap, enabled: !!e, syncNow };
}
