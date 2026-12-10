import { describe, expect, it } from 'vitest';
import { debtsToCents, history, saveSnapshot, totals } from './calc';
import { NETWORTH_KEY, parseNetWorth, readNetWorth, writeNetWorth } from './store';

const L = (id: string, cents: number) => ({ id, name: id, cents });
describe('totals', () => {
  it('adds own, owe and debts in cents', () => {
    expect(totals([L('a', 100050), L('b', 25)], [L('c', 30000)], 12345)).toEqual({ ownCents: 100075, oweCents: 42345, netCents: 57730 });
    expect(totals([], [L('c', 500)]).netCents).toBe(-500);
    expect(debtsToCents([{ balance: 10.01 }, { balance: 0.1 }])).toBe(1011);
  });
});
describe('snapshots', () => {
  const s = (month: string, o: number, w = 0) => ({ month, ownCents: o, oweCents: w });
  it('replaces within the same month and keeps order', () => {
    const l = saveSnapshot(saveSnapshot([s('2026-03', 100)], s('2026-01', 50)), s('2026-03', 300));
    expect(l).toEqual([s('2026-01', 50), s('2026-03', 300)]);
  });
  it('change vs previous, newest first', () => {
    const h = history([s('2026-01', 1000), s('2026-02', 2200, 0), s('2026-03', 2000, 100)]);
    expect(h.map(r => r.month)).toEqual(['2026-03', '2026-02', '2026-01']);
    expect(h.map(r => r.changeCents)).toEqual([-300, 1200, null]);
  });
});
describe('storage', () => {
  it('falls back safely and drops only bad items', () => {
    const r = parseNetWorth({ v: 1, own: [L('a', 5), { id: 'x' }, L('a', 9), L('n', -1)], owe: [], snapshots: [{ month: '2026-13', ownCents: 1, oweCents: 0 }, { month: '2026-02', ownCents: 1, oweCents: 0 }, { month: '2026-02', ownCents: 7, oweCents: 0 }] });
    expect(r.own.map(x => x.id)).toEqual(['a']);
    expect(r.snapshots).toEqual([{ month: '2026-02', ownCents: 7, oweCents: 0 }]);
    expect(parseNetWorth(42).own).toEqual([]);
    const mem = { v: '{oops' as string | null, getItem() { return this.v; }, setItem(_k: string, x: string) { this.v = x; } };
    expect(readNetWorth(mem).own).toEqual([]);
    expect(writeNetWorth({ v: 1, own: [L('a', 1)], owe: [], snapshots: [] }, mem)).toBe(true);
    expect(readNetWorth(mem).own).toHaveLength(1); expect(NETWORTH_KEY).toBe('perkpilot.networth.v1');
  });
});
