// Debts stay on the device: not in secret links, not in the account copy, only in a backup if asked.
import { describe, expect, it } from 'vitest';
import { actions, decodeWallet, emptyWallet, encodeWallet, exportJson, importJson, mergeWallets, migrate, shareUrl, WalletSchema } from '../store';
import { fromRemoteData, merge, toRemoteData, SYNC_FIELDS } from '../sync/merge';
import type { Debt } from './types';

const visa: Debt = { id: 'd1', name: 'Visa', type: 'card', balance: 1200, aprPct: 21.5, minPayment: 40, limit: 5000, dueDay: 12 };
const car: Debt = { id: 'd2', name: 'Car loan', type: 'car', balance: 9000, aprPct: 5, minPayment: 250, originalAmount: 15000, termMonths: 60 };
const withDebts = () => actions.upsertDebt(actions.upsertDebt({ ...emptyWallet(), cardIds: ['amex-gold'] }, visa), car);

describe('debts in the wallet', () => {
  it('is optional: old wallets load without it', () => {
    expect(WalletSchema.parse({}).debts).toBeUndefined();
    expect(migrate({ cardIds: ['a'] }).debts).toBeUndefined();
    expect('debts' in emptyWallet()).toBe(false);
  });
  it('upsert adds, replaces by id, removes; the last removal drops the field', () => {
    let w = withDebts();
    expect(w.debts).toHaveLength(2);
    w = actions.upsertDebt(w, { ...visa, balance: 900 });
    expect(w.debts!.find(d => d.id === 'd1')!.balance).toBe(900); expect(w.debts).toHaveLength(2);
    w = actions.removeDebt(actions.removeDebt(w, 'd1'), 'd2');
    expect('debts' in w).toBe(false);
  });
  it('rejects nonsense and keeps valid ones when migrating', () => {
    const w = migrate({ debts: [visa, { id: 'x', name: '', type: 'card', balance: -1, aprPct: 1, minPayment: 1 }, visa] });
    expect(w.debts).toEqual([visa]);
    expect(migrate({ debts: 'nope' }).debts).toBeUndefined();
  });
  it('caps at 30', () => {
    let w = emptyWallet();
    for (let i = 0; i < 35; i++) w = actions.upsertDebt(w, { ...visa, id: 'x' + i });
    expect(w.debts).toHaveLength(30);
  });
});

describe('never in a secret link or the account copy', () => {
  it('encodeWallet leaves debts out, decodeWallet ignores them even if a link carries them', () => {
    const w = withDebts();
    expect(decodeWallet(encodeWallet(w))!.debts).toBeUndefined();
    expect(shareUrl(w, { origin: 'https://x.app', pathname: '/' })).not.toContain(encodeURIComponent('Visa'));
    const sneaky = '1.' + btoa(JSON.stringify({ v: 1, cardIds: ['a'], debts: [visa] })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(decodeWallet(sneaky)!.debts).toBeUndefined();
  });
  it('sync: debts are not a sync field, not pushed, and ignored when pulled', () => {
    expect((SYNC_FIELDS as readonly string[]).includes('debts')).toBe(false);
    const remote = toRemoteData({ wallet: withDebts(), ts: {} });
    expect('debts' in remote).toBe(false);
    expect(JSON.stringify(remote)).not.toContain('Visa');
    expect(fromRemoteData({ ...remote, debts: [visa] }).wallet.debts).toBeUndefined();
    expect(merge({ wallet: withDebts(), ts: {} }, { wallet: emptyWallet(), ts: {} }).wallet.debts).toBeUndefined(); // the engine re-attaches local debts itself
  });
});

describe('backup file', () => {
  it('leaves debts out by default and puts them in only when asked', () => {
    const w = withDebts();
    expect(JSON.parse(exportJson(w)).debts).toBeUndefined();
    expect(JSON.parse(exportJson(w, { includeDebts: false })).debts).toBeUndefined();
    const on = importJson(exportJson(w, { includeDebts: true }));
    expect(on.ok && on.wallet.debts).toEqual([visa, car]);
    const off = importJson(exportJson(w));
    expect(off.ok && off.wallet.debts).toBeUndefined();
  });
});

describe('merging two wallets', () => {
  it('unions debts by id; mine win', () => {
    const a = actions.upsertDebt(emptyWallet(), visa), b = actions.upsertDebt(actions.upsertDebt(emptyWallet(), { ...visa, balance: 1 }), car);
    const m = mergeWallets(a, b);
    expect(m.debts!.map(d => d.id).sort()).toEqual(['d1', 'd2']); expect(m.debts!.find(d => d.id === 'd1')!.balance).toBe(1200);
    expect(mergeWallets(emptyWallet(), emptyWallet()).debts).toBeUndefined();
  });
});
