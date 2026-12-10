// Pure budget maths: month keys, totals, status. No storage, no React.
import { daysInMonth, fmt, parseYMD, type YMD } from '../dates';
import type { BudgetCategory, BudgetEntry, BudgetState } from './types';
import { MAX_CENTS } from './types';

/** "2026-03" */
export type MonthKey = string;
export const monthOf = (d: YMD): MonthKey => d.slice(0, 7);
export const monthKey = (y: number, m: number): MonthKey => `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`;
export function parseMonth(k: MonthKey): [number, number] { const [y, m] = parseYMD(k + '-01'); return [y, m]; }
/** Move n months (negative = back); crosses year boundaries. */
export function shiftMonth(k: MonthKey, n: number): MonthKey {
  const [y, m] = parseMonth(k);
  const t = y * 12 + (m - 1) + n;
  return monthKey(Math.floor(t / 12), (t % 12) + 1);
}
/** Default date for a new entry: today when viewing this month, else the 1st of the viewed month. */
export const defaultDate = (month: MonthKey, today: YMD): YMD => (monthOf(today) === month ? today : month + '-01');
export const clampDay = (month: MonthKey, d: number): YMD => { const [y, m] = parseMonth(month); return fmt(y, m, Math.min(Math.max(d, 1), daysInMonth(y, m))); };

/** "12.5", "$1,200", "7.999" -> cents (rounded). null when empty, negative, zero, not a number or too big. */
export function parseCents(text: string, allowZero = false): number | null {
  const t = text.trim().replace(/^\$/, '').replace(/,/g, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const c = Math.round(Number(t) * 100);
  if (!Number.isFinite(c) || c > MAX_CENTS || c < 0 || (c === 0 && !allowZero)) return null;
  return c;
}
/** Cents -> text for an input, no symbols: 1250 -> "12.5", 1200 -> "12". */
export const centsToText = (c: number) => String(c / 100);
export const dollars = (cents: number) => cents / 100;

export type Status = 'ok' | 'almost' | 'over';
/** Over 100% is "over"; 80% up to 100% is "almost used up". A zero budget with spending is "over". */
export function statusOf(spentCents: number, budgetCents: number): Status {
  if (budgetCents <= 0) return spentCents > 0 ? 'over' : 'ok';
  const r = spentCents / budgetCents;
  return r > 1 ? 'over' : r >= 0.8 ? 'almost' : 'ok';
}

export interface CategoryRow { category: BudgetCategory; spentCents: number; leftCents: number; ratio: number; status: Status; entries: BudgetEntry[] }
export interface MonthSummary { month: MonthKey; budgetCents: number; spentCents: number; leftCents: number; ratio: number; status: Status; rows: CategoryRow[] }

export const entriesIn = (entries: BudgetEntry[], month: MonthKey) => entries.filter(e => monthOf(e.date) === month);

/** Budget amounts carry over every month; only spending is per month. Total budget = sum of the categories. */
export function summarize(state: Pick<BudgetState, 'categories' | 'entries'>, month: MonthKey): MonthSummary {
  const inMonth = entriesIn(state.entries, month);
  const rows: CategoryRow[] = state.categories.map(category => {
    const entries = inMonth.filter(e => e.categoryId === category.id).sort((a, b) => b.date.localeCompare(a.date));
    const spentCents = entries.reduce((s, e) => s + e.cents, 0);
    return { category, spentCents, leftCents: category.budgetCents - spentCents, ratio: category.budgetCents > 0 ? spentCents / category.budgetCents : 0, status: statusOf(spentCents, category.budgetCents), entries };
  });
  const budgetCents = state.categories.reduce((s, c) => s + c.budgetCents, 0);
  const spentCents = inMonth.reduce((s, e) => s + e.cents, 0);
  return { month, budgetCents, spentCents, leftCents: budgetCents - spentCents, ratio: budgetCents > 0 ? spentCents / budgetCents : 0, status: statusOf(spentCents, budgetCents), rows };
}

/** Removing a category moves its spending to another one so nothing is lost. The last category cannot be removed. */
export function removeCategory(state: BudgetState, id: string): BudgetState {
  const left = state.categories.filter(c => c.id !== id);
  if (left.length === state.categories.length || left.length === 0) return state;
  const fallback = (left.find(c => c.cat === 'other') ?? left[left.length - 1]).id;
  return { ...state, categories: left, entries: state.entries.map(e => (e.categoryId === id ? { ...e, categoryId: fallback } : e)) };
}
