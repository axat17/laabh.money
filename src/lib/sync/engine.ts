// Local-first sync engine. The wallet in localStorage is always the source the UI reads; the account copy
// (Supabase `wallets` row) is brought in line with it:
//   * signed out  -> nothing is ever sent; we only remember (locally) when each field last changed
//   * sign-in     -> fetch the row; first time on this device for this account: merge(local, remote) and write both
//   * edits       -> debounced push; before pushing we re-read the row and, if someone else wrote since our last
//                    sync, merge first (so last write wins *after* merge)
//   * offline/errors -> status 'offline' / 'error', retried with backoff and when the browser comes back online
import type { KV, WalletState } from '../store';
import { fromRemoteData, merge, sameWallet, toRemoteData, touch, type FieldTimes, type Stamped } from './merge';

export type SyncStatus = 'disabled' | 'idle' | 'syncing' | 'synced' | 'offline' | 'error';
export interface SyncSnapshot {
  status: SyncStatus;
  /** ms since epoch of the last successful sync on this device. */
  lastSyncedAt: number | null;
  error: string | null;
  /** Local changes not yet saved to the account. */
  pending: boolean;
}
export interface RemoteRow { data: unknown; updatedAt: string }
export interface SyncRemote {
  fetch(userId: string): Promise<RemoteRow | null>;
  /** Upserts the row; resolves to the server's new updated_at. */
  push(userId: string, data: Record<string, unknown>): Promise<string>;
}
export interface SyncStoreLike {
  getState(): WalletState;
  subscribe(l: () => void): () => void;
  replace(w: WalletState): void;
}
export interface SyncMeta {
  ts: FieldTimes;
  /** Account this device last synced with (null = never). */
  userId: string | null;
  remoteUpdatedAt: string | null;
  lastSyncedAt: number | null;
  dirty: boolean;
}
export const SYNC_META_KEY = 'perkpilot.sync.v1';
export const RETRY_MS = [5_000, 15_000, 30_000, 60_000, 120_000, 300_000];

export interface SyncDeps {
  store: SyncStoreLike;
  remote: SyncRemote;
  storage: KV | null;
  now?: () => number;
  isOnline?: () => boolean;
  debounceMs?: number;
}

export function loadMeta(storage: KV | null): SyncMeta {
  const empty: SyncMeta = { ts: {}, userId: null, remoteUpdatedAt: null, lastSyncedAt: null, dirty: false };
  try {
    const raw = storage?.getItem(SYNC_META_KEY);
    if (!raw) return empty;
    const o = JSON.parse(raw) as Partial<SyncMeta>;
    return {
      ts: o.ts && typeof o.ts === 'object' ? o.ts : {},
      userId: typeof o.userId === 'string' ? o.userId : null,
      remoteUpdatedAt: typeof o.remoteUpdatedAt === 'string' ? o.remoteUpdatedAt : null,
      lastSyncedAt: typeof o.lastSyncedAt === 'number' ? o.lastSyncedAt : null,
      dirty: o.dirty === true,
    };
  } catch { return empty; }
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e));
const looksOffline = (m: string) => /failed to fetch|networkerror|network request failed|load failed|fetch failed|timed? ?out|offline/i.test(m);

export function createSyncEngine(deps: SyncDeps) {
  const now = deps.now ?? Date.now;
  const isOnline = deps.isOnline ?? (() => typeof navigator === 'undefined' || navigator.onLine !== false);
  const debounceMs = deps.debounceMs ?? 1500;
  const { store, remote, storage } = deps;

  let meta = loadMeta(storage);
  let user: string | null = null;
  let snap: SyncSnapshot = { status: 'idle', lastSyncedAt: meta.lastSyncedAt, error: null, pending: meta.dirty };
  const listeners = new Set<() => void>();
  const setSnap = (p: Partial<SyncSnapshot>) => { snap = { ...snap, ...p }; listeners.forEach(l => l()); };
  const saveMeta = () => { try { storage?.setItem(SYNC_META_KEY, JSON.stringify(meta)); } catch { /* quota: not fatal */ } };

  let prev = store.getState();
  let applying = false;
  let version = 0;
  let pushTimer: ReturnType<typeof setTimeout> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let retries = 0;
  let running: Promise<void> | null = null;
  let again = false;

  // Track per-field change times locally (always; nothing leaves the device unless signed in).
  const unsubscribe = store.subscribe(() => {
    const next = store.getState();
    if (applying || next === prev) { prev = next; return; }
    const ts = touch(meta.ts, prev, next, now());
    prev = next;
    if (ts === meta.ts) return;
    meta = { ...meta, ts, dirty: true };
    version++;
    saveMeta();
    setSnap({ pending: true });
    if (user) schedulePush();
  });

  function clearTimers() {
    if (pushTimer) clearTimeout(pushTimer);
    if (retryTimer) clearTimeout(retryTimer);
    pushTimer = retryTimer = null;
  }
  function schedulePush() {
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { pushTimer = null; void syncNow(); }, debounceMs);
  }
  function scheduleRetry() {
    if (retryTimer || !user) return;
    const delay = RETRY_MS[Math.min(retries, RETRY_MS.length - 1)];
    retries++;
    retryTimer = setTimeout(() => { retryTimer = null; void syncNow(); }, delay);
  }
  function applyLocal(s: Stamped) {
    applying = true;
    try { if (!sameWallet(store.getState(), s.wallet)) { const debts = store.getState().debts; store.replace(debts ? { ...s.wallet, debts } : s.wallet); } } // debts are device-only: keep them
    finally { applying = false; prev = store.getState(); }
    meta = { ...meta, ts: s.ts };
  }

  async function runOnce(): Promise<void> {
    const uid = user;
    if (!uid) return;
    if (!isOnline()) { setSnap({ status: 'offline', error: null }); scheduleRetry(); return; }
    setSnap({ status: 'syncing', error: null });
    const startVersion = version;
    try {
      const row = await remote.fetch(uid);
      if (user !== uid) return; // signed out while waiting
      const local: Stamped = { wallet: store.getState(), ts: meta.ts };
      const first = meta.userId !== uid;
      let toPush: Stamped | null = null;
      if (!row) toPush = local;
      else {
        const rem = fromRemoteData(row.data);
        if (first || row.updatedAt !== meta.remoteUpdatedAt) {
          if (first || meta.dirty) {
            const merged = merge(local, rem);
            applyLocal(merged);
            if (!sameWallet(merged.wallet, rem.wallet) || JSON.stringify(merged.ts) !== JSON.stringify(rem.ts)) toPush = merged;
          } else applyLocal(rem); // only the account changed: take it
          meta = { ...meta, remoteUpdatedAt: row.updatedAt };
        } else if (meta.dirty) toPush = local;
      }
      if (toPush) {
        const at = await remote.push(uid, toRemoteData(toPush));
        if (user !== uid) return;
        meta = { ...meta, remoteUpdatedAt: at };
      }
      const t = now();
      meta = { ...meta, userId: uid, lastSyncedAt: t, dirty: version === startVersion ? false : meta.dirty };
      saveMeta();
      retries = 0;
      if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
      setSnap({ status: 'synced', lastSyncedAt: t, error: null, pending: meta.dirty });
      if (meta.dirty) schedulePush();
    } catch (e) {
      if (user !== uid) return;
      const m = errMsg(e);
      saveMeta();
      setSnap(!isOnline() || looksOffline(m) ? { status: 'offline', error: null } : { status: 'error', error: m });
      scheduleRetry();
    }
  }

  /** Sync now (single-flight: a call during a run queues exactly one more run). */
  function syncNow(): Promise<void> {
    if (!user) return Promise.resolve();
    if (running) { again = true; return running; }
    running = (async () => {
      try {
        do { again = false; await runOnce(); } while (again && user);
      } finally { running = null; }
    })();
    return running;
  }

  return {
    getSnapshot: () => snap,
    subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
    getMeta: () => meta,
    /** Signed-in account id, or null when signed out (stops all network activity). */
    setUser(id: string | null) {
      if (id === user) return;
      user = id;
      clearTimers();
      retries = 0;
      if (!id) { setSnap({ status: 'idle', error: null }); return; }
      void syncNow();
    },
    syncNow,
    /** Push pending edits right away (e.g. before sign-out). */
    async flush() {
      if (!user) return;
      if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
      if (meta.dirty || running) await syncNow();
    },
    /** Pull if the last sync is older than `maxAgeMs` (used on focus / back online). */
    maybePull(maxAgeMs = 30_000) {
      if (user && (!meta.lastSyncedAt || now() - meta.lastSyncedAt > maxAgeMs || snap.status === 'offline' || snap.status === 'error')) void syncNow();
    },
    dispose() { clearTimers(); unsubscribe(); listeners.clear(); user = null; },
  };
}
export type SyncEngine = ReturnType<typeof createSyncEngine>;
