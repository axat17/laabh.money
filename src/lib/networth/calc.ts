// Pure net worth maths: totals, month snapshots, change vs the month before.
import type { Line, Snapshot } from './types';

export const sum = (lines: Line[]) => lines.reduce((s, l) => s + l.cents, 0);
export const debtsToCents = (debts: { balance: number }[]) => debts.reduce((s, d) => s + Math.round(d.balance * 100), 0);
export interface Totals { ownCents: number; oweCents: number; netCents: number }
/** Own, owe (typed lines plus the debts from My debts) and the difference. */
export function totals(own: Line[], owe: Line[], debtCents = 0): Totals {
  const ownCents = sum(own); const oweCents = sum(owe) + Math.max(0, debtCents);
  return { ownCents, oweCents, netCents: ownCents - oweCents };
}
export const netOf = (s: Snapshot) => s.ownCents - s.oweCents;
/** One snapshot per calendar month: saving again in the same month replaces it. Oldest first. */
export function saveSnapshot(list: Snapshot[], snap: Snapshot): Snapshot[] {
  return [...list.filter(s => s.month !== snap.month), snap].sort((a, b) => a.month.localeCompare(b.month));
}
export interface HistoryRow { month: string; netCents: number; changeCents: number | null }
/** Newest first, each with the change from the month before it (null for the first ever). */
export function history(list: Snapshot[]): HistoryRow[] {
  const sorted = [...list].sort((a, b) => a.month.localeCompare(b.month));
  return sorted.map((s, i) => ({ month: s.month, netCents: netOf(s), changeCents: i === 0 ? null : netOf(s) - netOf(sorted[i - 1]) })).reverse();
}
