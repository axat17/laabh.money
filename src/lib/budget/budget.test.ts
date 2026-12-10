import { describe, expect, it } from 'vitest';
import { centsToText, defaultDate, parseCents, removeCategory, shiftMonth, statusOf, summarize } from './calc';
import { BUDGET_KEY, parseBudget, readBudget, writeBudget } from './store';
import { emptyBudget, type BudgetState } from './types';

const base = (): BudgetState => ({
  v: 1,
  categories: [{ id: 'g', name: 'Groceries', cat: 'groceries', budgetCents: 50000 }, { id: 'o', name: 'Everything else', cat: 'other', budgetCents: 10000 }],
  entries: [
    { id: '1', date: '2026-03-02', categoryId: 'g', cents: 12050 },
    { id: '2', date: '2026-03-20', categoryId: 'g', cents: 8000 },
    { id: '3', date: '2026-03-21', categoryId: 'o', cents: 500 },
    { id: '4', date: '2026-04-01', categoryId: 'g', cents: 99900 },
  ],
});
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, m }; };

describe('totals', () => {
  it('adds up per category and overall; total budget is the sum of categories', () => {
    const s = summarize(base(), '2026-03');
    expect(s.budgetCents).toBe(60000); expect(s.spentCents).toBe(20550); expect(s.leftCents).toBe(39450);
    expect(s.rows[0].spentCents).toBe(20050); expect(s.rows[0].leftCents).toBe(29950); expect(s.rows[1].leftCents).toBe(9500);
  });
  it('keeps each month separate while budget amounts carry over', () => {
    const a = summarize(base(), '2026-03'), b = summarize(base(), '2026-04'), c = summarize(base(), '2026-05');
    expect(b.spentCents).toBe(99900); expect(b.status).toBe('over'); expect(a.spentCents).toBe(20550);
    expect(c.spentCents).toBe(0); expect(c.budgetCents).toBe(60000);
  });
});
describe('status', () => {
  it('is ok under 80%, almost from 80% to 100%, over past 100%', () => {
    expect(statusOf(7999, 10000)).toBe('ok'); expect(statusOf(8000, 10000)).toBe('almost');
    expect(statusOf(10000, 10000)).toBe('almost'); expect(statusOf(10001, 10000)).toBe('over');
    expect(statusOf(0, 0)).toBe('ok'); expect(statusOf(1, 0)).toBe('over');
  });
});
describe('input', () => {
  it('rounds to cents and accepts $ and commas', () => {
    expect(parseCents('12.5')).toBe(1250); expect(parseCents('$1,200')).toBe(120000); expect(parseCents('0.1')).toBe(10);
    expect(parseCents('7.999')).toBe(800); expect(parseCents('19.99')).toBe(1999); 
    expect(centsToText(1250)).toBe('12.5');
  });
  it('rejects negative, zero, non-numeric and huge input', () => {
    for (const t of ['', ' ', '-5', 'abc', '1e3', '12.3.4', '0', '$', '99999999999']) expect(parseCents(t), t).toBeNull();
    expect(parseCents('0', true)).toBe(0);
  });
});
describe('months', () => {
  it('moves across year boundaries', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01'); expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-03', -15)).toBe('2024-12'); expect(shiftMonth('2026-03', 0)).toBe('2026-03');
  });
  it('defaults the date to today only inside the viewed month', () => {
    expect(defaultDate('2026-03', '2026-03-14')).toBe('2026-03-14'); expect(defaultDate('2026-02', '2026-03-14')).toBe('2026-02-01');
  });
});
describe('removing a category', () => {
  it('moves its spending to Everything else and refuses to remove the last one', () => {
    const s = removeCategory(base(), 'g');
    expect(s.categories).toHaveLength(1); expect(s.entries.every(e => e.categoryId === 'o')).toBe(true);
    expect(removeCategory(s, 'o')).toBe(s);
  });
});
describe('storage', () => {
  it('round-trips and uses its own key', () => {
    const m = mem(); expect(writeBudget(base(), m)).toBe(true);
    expect([...m.m.keys()]).toEqual([BUDGET_KEY]); expect(BUDGET_KEY).not.toBe('perkpilot.v1');
    expect(readBudget(m)).toEqual(base());
  });
  it('falls back to empty on corrupt or missing data and drops only bad items', () => {
    const m = mem(); m.setItem(BUDGET_KEY, '{nope'); expect(readBudget(m)).toEqual(emptyBudget());
    expect(readBudget(mem())).toEqual(emptyBudget()); expect(readBudget(null)).toEqual(emptyBudget());
    expect(parseBudget({ v: 2, categories: [], entries: [] })).toEqual(emptyBudget());
    expect(parseBudget('x')).toEqual(emptyBudget());
    const p = parseBudget({ v: 1, categories: [base().categories[0], { id: 'x', name: '', budgetCents: 1 }, { id: 'n', name: 'Neg', budgetCents: -5 }],
      entries: [base().entries[0], { id: 'bad', date: '2026-03-02', categoryId: 'g', cents: -3 }, { id: 'nan', date: 'soon', categoryId: 'g', cents: 5 }, { id: 'orph', date: '2026-03-02', categoryId: 'zzz', cents: 5 }] });
    expect(p.categories).toHaveLength(1); expect(p.entries).toHaveLength(1);
  });
  it('write fails quietly when storage throws', () => { expect(writeBudget(base(), { getItem: () => null, setItem: () => { throw new Error('full'); } })).toBe(false); });
});
