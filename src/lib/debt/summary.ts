import type { Debt } from './types';
import type { DebtInput } from './payoff';
import { round2 } from './money';

export interface DebtTotals { owed: number; minimums: number; avgRatePct: number; count: number }
/** Totals row: what you owe, minimums per month, and the average rate weighted by balance. */
export function totals(debts: Debt[]): DebtTotals {
  const owed = round2(debts.reduce((s, d) => s + d.balance, 0));
  const minimums = round2(debts.reduce((s, d) => s + d.minPayment, 0));
  const avgRatePct = owed > 0 ? debts.reduce((s, d) => s + d.balance * d.aprPct, 0) / owed : 0;
  return { owed, minimums, avgRatePct, count: debts.length };
}
export const toInputs = (debts: Debt[]): DebtInput[] => debts.map(d => ({ id: d.id, name: d.name, balance: d.balance, aprPct: d.aprPct, minPayment: d.minPayment }));
