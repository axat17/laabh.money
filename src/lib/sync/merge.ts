// Pure merge logic for local-first sync. No I/O here — fully unit tested in merge.test.ts.
//
// Every top-level wallet field carries its own "last changed" time (ms since epoch) in FieldTimes.
// Times are tracked on this device only when the field really changes; a missing time counts as 0 (never edited).
import { emptyWallet, migrate, WalletSchema, type WalletState } from '../store';

export const SYNC_FIELDS = ['cardIds', 'openDates', 'used', 'balances', 'bonusProgress', 'spendProfile', 'usage', 'subscriptions', 'favourites', 'settings'] as const;
export type SyncField = typeof SYNC_FIELDS[number];
export type FieldTimes = Partial<Record<SyncField, number>>;
/** A wallet plus the per-field change times. This is what we store in the `wallets.data` column. */
export interface Stamped { wallet: WalletState; ts: FieldTimes }

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const DEFAULTS = emptyWallet();
const isDefault = (w: WalletState, f: SyncField) => same(w[f], DEFAULTS[f]);

/** Fields whose value differs between two wallets. */
export function changedFields(prev: WalletState, next: WalletState): SyncField[] {
  return SYNC_FIELDS.filter(f => prev[f] !== next[f] && !same(prev[f], next[f]));
}
export const sameWallet = (a: WalletState, b: WalletState) => changedFields(a, b).length === 0;

/** Stamp the fields that changed between prev and next with `now`. */
export function touch(ts: FieldTimes, prev: WalletState, next: WalletState, now: number): FieldTimes {
  const changed = changedFields(prev, next);
  if (!changed.length) return ts;
  const out = { ...ts };
  for (const f of changed) out[f] = Math.max(now, (ts[f] ?? 0) + 1); // monotonic even if the clock goes backwards
  return out;
}

/**
 * Which side's value wins for one field: the newer time; on a tie (e.g. both never edited since the feature shipped)
 * prefer a non-empty value, then the remote (the account copy).
 */
function pick(f: SyncField, local: Stamped, remote: Stamped): 'local' | 'remote' {
  const lt = local.ts[f] ?? 0, rt = remote.ts[f] ?? 0;
  if (lt !== rt) return lt > rt ? 'local' : 'remote';
  if (isDefault(remote.wallet, f) && !isDefault(local.wallet, f)) return 'local';
  return 'remote';
}

/**
 * merge(local, remote):
 *  - cardIds: union (newer side's order first)
 *  - openDates: union of keys; same card on both sides -> the newer side's date
 *  - used (ticked free money) and usage (the day + value of each tick): union
 *  - balances / bonusProgress / spendProfile / subscriptions / favourites / settings: whole field from the newer side
 * Union fields get max(time); newer-wins fields keep the winner's time. Pure; never throws.
 */
export function merge(local: Stamped, remote: Stamped): Stamped {
  const L = local.wallet, R = remote.wallet;
  const win = (f: SyncField) => (pick(f, local, remote) === 'local' ? local : remote);
  const lose = (f: SyncField) => (pick(f, local, remote) === 'local' ? remote : local);
  const maxTs = (f: SyncField) => Math.max(local.ts[f] ?? 0, remote.ts[f] ?? 0);
  const ts: FieldTimes = {};
  const setTs = (f: SyncField, t: number) => { if (t > 0) ts[f] = t; };

  const cardIds = [...new Set([...win('cardIds').wallet.cardIds, ...lose('cardIds').wallet.cardIds])];
  setTs('cardIds', maxTs('cardIds'));
  const openDates = { ...lose('openDates').wallet.openDates, ...win('openDates').wallet.openDates };
  setTs('openDates', maxTs('openDates'));
  const used = { ...L.used, ...R.used };
  setTs('used', maxTs('used'));
  // A tick present on both sides keeps one dated entry (the newer side's); ticks only on one side are kept.
  const usage = { ...lose('usage').wallet.usage, ...win('usage').wallet.usage };
  setTs('usage', maxTs('usage'));

  const out: Record<string, unknown> = { v: 1, cardIds, openDates, used, usage };
  for (const f of ['balances', 'bonusProgress', 'spendProfile', 'subscriptions', 'favourites', 'settings'] as const) {
    const w = win(f);
    out[f] = w.wallet[f];
    setTs(f, w.ts[f] ?? 0);
  }
  const parsed = WalletSchema.safeParse(out);
  return { wallet: parsed.success ? parsed.data : migrate(out), ts };
}

/** Serialise for the `wallets.data` jsonb column: the normal wallet JSON plus `_ts`. */
export function toRemoteData(s: Stamped): Record<string, unknown> {
  const { debts: _debts, ...wallet } = s.wallet; // debts never leave the device
  return { ...wallet, _ts: s.ts };
}
/** Parse whatever is in the column (lenient: bad fields reset, unknown fields ignored). */
export function fromRemoteData(raw: unknown): Stamped {
  const { debts: _d, ...clean } = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const wallet = migrate(clean);
  return { wallet, ts: parseTimes(raw && typeof raw === 'object' ? (raw as { _ts?: unknown })._ts : undefined) };
}
export function parseTimes(raw: unknown): FieldTimes {
  const ts: FieldTimes = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return ts;
  for (const f of SYNC_FIELDS) {
    const v = (raw as Record<string, unknown>)[f];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) ts[f] = v;
  }
  return ts;
}
