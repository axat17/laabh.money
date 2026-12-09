import { actions, createWalletStore, type KV } from '../store';
import { createSyncEngine, loadMeta, SYNC_META_KEY, type RemoteRow, type SyncRemote } from './engine';

const memKV = (): KV & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: k => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: k => void data.delete(k) };
};
function fakeRemote(initial: Record<string, RemoteRow> = {}) {
  const rows = new Map(Object.entries(initial));
  let n = 0;
  const calls: string[] = [];
  let fail: Error | null = null;
  const r: SyncRemote & { rows: typeof rows; calls: string[]; failWith(e: Error | null): void } = {
    rows, calls, failWith: e => { fail = e; },
    async fetch(uid) { calls.push('fetch'); if (fail) throw fail; return rows.get(uid) ?? null; },
    async push(uid, data) { calls.push('push'); if (fail) throw fail; const at = `t${++n}`; rows.set(uid, { data: JSON.parse(JSON.stringify(data)), updatedAt: at }); return at; },
  };
  return r;
}
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('sync engine', () => {
  it('sends nothing while signed out, but remembers change times locally', async () => {
    const kv = memKV(); const store = createWalletStore(kv); const remote = fakeRemote();
    const eng = createSyncEngine({ store, remote, storage: kv, now: () => 1000, debounceMs: 10 });
    store.update(w => actions.addCard(w, 'a'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(remote.calls).toEqual([]);
    expect(loadMeta(kv).ts.cardIds).toBe(1000);
    expect(eng.getSnapshot()).toMatchObject({ status: 'idle', pending: true });
  });

  it('first sign-in with no account row uploads the local wallet', async () => {
    const kv = memKV(); const store = createWalletStore(kv); const remote = fakeRemote();
    store.update(w => actions.addCard(w, 'a'));
    const eng = createSyncEngine({ store, remote, storage: kv });
    eng.setUser('u1'); await flush();
    expect(remote.calls).toEqual(['fetch', 'push']);
    expect((remote.rows.get('u1')!.data as { cardIds: string[] }).cardIds).toEqual(['a']);
    expect(eng.getSnapshot()).toMatchObject({ status: 'synced', pending: false });
    expect(loadMeta(kv)).toMatchObject({ userId: 'u1', remoteUpdatedAt: 't1', dirty: false });
  });

  it('first sign-in with an existing row merges both ways', async () => {
    const kv = memKV(); const store = createWalletStore(kv);
    store.update(w => actions.addCard(w, 'local'));
    const remote = fakeRemote({ u1: { data: { cardIds: ['remote'], balances: { mr: 5 }, _ts: { cardIds: 1, balances: 1 } }, updatedAt: 'r0' } });
    const eng = createSyncEngine({ store, remote, storage: kv, now: () => 50 });
    eng.setUser('u1'); await flush();
    expect(new Set(store.getState().cardIds)).toEqual(new Set(['local', 'remote']));
    expect(store.getState().balances).toEqual({ mr: 5 });
    const pushed = remote.rows.get('u1')!.data as { cardIds: string[] };
    expect(new Set(pushed.cardIds)).toEqual(new Set(['local', 'remote']));
    expect(remote.calls).toEqual(['fetch', 'push']);
  });

  it('does not push when merge result equals the account copy', async () => {
    const kv = memKV(); const store = createWalletStore(kv);
    const remote = fakeRemote({ u1: { data: { cardIds: ['x'], _ts: { cardIds: 9 } }, updatedAt: 'r0' } });
    const eng = createSyncEngine({ store, remote, storage: kv });
    eng.setUser('u1'); await flush();
    expect(store.getState().cardIds).toEqual(['x']);
    expect(remote.calls).toEqual(['fetch']);
  });

  it('debounces pushes of local edits', async () => {
    const kv = memKV(); const store = createWalletStore(kv); const remote = fakeRemote();
    const eng = createSyncEngine({ store, remote, storage: kv, debounceMs: 500 });
    eng.setUser('u1'); await flush();
    remote.calls.length = 0;
    store.update(w => actions.addCard(w, 'a'));
    store.update(w => actions.addCard(w, 'b'));
    store.update(w => actions.setBalance(w, 'mr', 10));
    await vi.advanceTimersByTimeAsync(499);
    expect(remote.calls).toEqual([]);
    await vi.advanceTimersByTimeAsync(10);
    expect(remote.calls).toEqual(['fetch', 'push']);
    expect((remote.rows.get('u1')!.data as { cardIds: string[] }).cardIds).toEqual(['a', 'b']);
  });

  it('takes the account copy when only the account changed', async () => {
    const kv = memKV(); const store = createWalletStore(kv); const remote = fakeRemote();
    const eng = createSyncEngine({ store, remote, storage: kv });
    eng.setUser('u1'); await flush();
    remote.rows.set('u1', { data: { cardIds: ['other-device'], _ts: { cardIds: 99 } }, updatedAt: 'r9' });
    remote.calls.length = 0;
    await eng.syncNow();
    expect(store.getState().cardIds).toEqual(['other-device']);
    expect(remote.calls).toEqual(['fetch']);
    expect(eng.getSnapshot().pending).toBe(false);
  });

  it('merges when both sides changed, then last write wins', async () => {
    let t = 100;
    const kv = memKV(); const store = createWalletStore(kv); const remote = fakeRemote();
    const eng = createSyncEngine({ store, remote, storage: kv, now: () => t, debounceMs: 100 });
    eng.setUser('u1'); await flush();
    remote.rows.set('u1', { data: { cardIds: ['b'], balances: { mr: 1 }, _ts: { cardIds: 200, balances: 200 } }, updatedAt: 'other' });
    t = 300;
    store.update(w => actions.addCard(w, 'a'));
    await vi.advanceTimersByTimeAsync(150);
    expect(new Set(store.getState().cardIds)).toEqual(new Set(['a', 'b']));
    expect(store.getState().balances).toEqual({ mr: 1 });
    expect(new Set((remote.rows.get('u1')!.data as { cardIds: string[] }).cardIds)).toEqual(new Set(['a', 'b']));
  });

  it('goes offline and retries with backoff', async () => {
    let online = false;
    const kv = memKV(); const store = createWalletStore(kv); const remote = fakeRemote();
    const eng = createSyncEngine({ store, remote, storage: kv, isOnline: () => online });
    eng.setUser('u1'); await flush();
    expect(eng.getSnapshot().status).toBe('offline');
    expect(remote.calls).toEqual([]);
    online = true;
    await vi.advanceTimersByTimeAsync(5_000);
    expect(eng.getSnapshot().status).toBe('synced');
  });

  it('network errors -> offline; other errors -> error; both retry', async () => {
    const kv = memKV(); const store = createWalletStore(kv); const remote = fakeRemote();
    const eng = createSyncEngine({ store, remote, storage: kv });
    remote.failWith(new TypeError('Failed to fetch'));
    eng.setUser('u1'); await flush();
    expect(eng.getSnapshot().status).toBe('offline');
    remote.failWith(new Error('permission denied for table wallets'));
    await vi.advanceTimersByTimeAsync(5_000);
    expect(eng.getSnapshot()).toMatchObject({ status: 'error', error: 'permission denied for table wallets' });
    remote.failWith(null);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(eng.getSnapshot().status).toBe('synced');
  });

  it('stops all traffic on sign-out and merges again for a different account', async () => {
    const kv = memKV(); const store = createWalletStore(kv);
    const remote = fakeRemote({ u2: { data: { cardIds: ['theirs'] }, updatedAt: 'x' } });
    const eng = createSyncEngine({ store, remote, storage: kv, debounceMs: 10 });
    eng.setUser('u1'); await flush();
    eng.setUser(null);
    remote.calls.length = 0;
    store.update(w => actions.addCard(w, 'mine'));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(remote.calls).toEqual([]);
    eng.setUser('u2'); await flush();
    expect(new Set(store.getState().cardIds)).toEqual(new Set(['mine', 'theirs']));
  });

  it('flush pushes pending edits immediately', async () => {
    const kv = memKV(); const store = createWalletStore(kv); const remote = fakeRemote();
    const eng = createSyncEngine({ store, remote, storage: kv, debounceMs: 60_000 });
    eng.setUser('u1'); await flush();
    store.update(w => actions.addCard(w, 'z'));
    await eng.flush();
    expect((remote.rows.get('u1')!.data as { cardIds: string[] }).cardIds).toEqual(['z']);
    expect(kv.data.has(SYNC_META_KEY)).toBe(true);
    eng.dispose();
  });
});
