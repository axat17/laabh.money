import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { Debt } from './debt/types';
import { actions, type Favourite, createWalletStore, encodeWallet, exportJson, importJson, shareUrl, type KV, type WalletSettings, type WalletState, type WalletStore } from './store';

function getStorage(): KV | null { try { return window.localStorage; } catch { return null; } }
let store: WalletStore | null = null;
export function getWalletStore(): WalletStore { return (store ??= createWalletStore(getStorage())); }
/** Test hook. */
export function setWalletStore(s: WalletStore | null) { store = s; }

/** Ask the browser to keep storage from being evicted (W4). Resolves to whether it's persistent. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    const already = await navigator.storage.persisted?.();
    return already || (await navigator.storage.persist());
  } catch { return false; }
}

/**
 * Wallet hook for all features. `wallet` is the immutable state; `actions` mutate + persist.
 *   const { wallet, actions } = useWallet();
 *   actions.setBalance('amex-mr', 50000); actions.setSpend({groceries: 600});
 */
export function useWallet() {
  const s = getWalletStore();
  const wallet = useSyncExternalStore(s.subscribe, s.getState);
  const meta = useSyncExternalStore(s.subscribe, s.getMeta);
  const has = useCallback((id: string) => wallet.cardIds.includes(id), [wallet.cardIds]);
  const api = useMemo(() => ({
    addCard: (id: string) => s.update(w => actions.addCard(w, id)),
    removeCard: (id: string) => s.update(w => actions.removeCard(w, id)),
    setOpenDate: (id: string, date: string | null) => s.update(w => actions.setOpenDate(w, id, date)),
    toggleUsed: (key: string) => s.update(w => actions.toggleUsed(w, key)),
    /** Tick/untick with the day and dollar value remembered (powers "You used $410 of $1,200"). */
    toggleUsedWith: (key: string, entry: { date: string; valueUsd: number }) => s.update(w => actions.toggleUsedWith(w, key, entry)),
    setSubscription: (id: string, monthlyUsd: number | null) => s.update(w => actions.setSubscription(w, id, monthlyUsd)),
    setBalance: (currencyId: string, amount: number | null) => s.update(w => actions.setBalance(w, currencyId, amount)),
    setBonus: (cardId: string, p: { startDate: string; spentUsd?: number } | null) => s.update(w => actions.setBonus(w, cardId, p)),
    addFavourite: (f: Favourite) => s.update(w => actions.addFavourite(w, f)),
    removeFavourite: (id: string) => s.update(w => actions.removeFavourite(w, id)),
    upsertDebt: (d: Debt) => s.update(w => actions.upsertDebt(w, d)),
    removeDebt: (id: string) => s.update(w => actions.removeDebt(w, id)),
    setSpend: (profile: Record<string, number>) => s.update(w => actions.setSpend(w, profile)),
    setSettings: (patch: Partial<WalletSettings>) => s.update(w => actions.setSettings(w, patch)),
    replace: (w: WalletState) => s.replace(w),
    merge: (w: WalletState) => s.merge(w),
    clear: () => s.clear(),
    exportJson: (opts?: { includeDebts?: boolean }) => exportJson(s.getState(), opts),
    importJson: (text: string) => { const r = importJson(text); if (r.ok) { const mine = s.getState().debts; s.replace(!r.wallet.debts && mine ? { ...r.wallet, debts: mine } : r.wallet); } return r; }, // a backup without debts keeps the ones on this device
    shareUrl: () => shareUrl(s.getState(), window.location),
    encode: () => encodeWallet(s.getState()),
    requestPersistence: async () => s.setPersisted(await requestPersistence()),
  }), [s]);
  return { wallet, meta, has, actions: api };
}
