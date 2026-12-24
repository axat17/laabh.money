// Money formulas shared by the calculators. Rates are yearly percents; time is in months unless it says years.
import { monthlyPayment, amortize } from '../debt/amortization';
import { round2 } from '../debt/money';

/** Balance after each year (index 0 = today), adding `add` at the end of every month. */
export function growth(start: number, add: number, ratePct: number, years: number): number[] {
  const r = ratePct / 1200, out = [round2(start)];
  let b = start;
  for (let m = 1; m <= Math.round(years * 12); m++) { b = b * (1 + r) + add; if (m % 12 === 0) out.push(round2(b)); }
  if (Math.round(years * 12) % 12) out.push(round2(b));
  return out;
}
export const grow = (start: number, add: number, ratePct: number, years: number) => growth(start, add, ratePct, years).at(-1)!;
/** Months until savings reach a goal; null after 100 years. */
export function monthsToGoal(start: number, add: number, ratePct: number, goal: number): number | null {
  const r = ratePct / 1200; let b = start, m = 0;
  while (b < goal) { const n = b * (1 + r) + add; if (n <= b || ++m > 1200) return null; b = n; }
  return m;
}
/** What to put away each month to reach a goal. */
export function saveEachMonth(start: number, ratePct: number, goal: number, months: number): number {
  if (months <= 0) return Math.max(0, goal - start);
  const r = ratePct / 1200, f = Math.pow(1 + r, months);
  const need = goal - start * f;
  return need <= 0 ? 0 : round2(r === 0 ? need / months : need * r / (f - 1));
}
/** How much a monthly payment can borrow. */
export function borrowFrom(payment: number, ratePct: number, months: number): number {
  const r = ratePct / 1200;
  return round2(r === 0 ? payment * months : payment * (1 - Math.pow(1 + r, -months)) / r);
}
/** The yearly rate that includes fees: the rate at which `payment` × `months` pays back only the cash you received. */
export function trueApr(cashInHand: number, payment: number, months: number): number {
  if (cashInHand <= 0 || payment * months <= cashInHand) return 0;
  let lo = 0, hi = 1000;
  for (let i = 0; i < 100; i++) { const mid = (lo + hi) / 2; if (borrowFrom(payment, mid, months) > cashInHand) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
/** What is still owed after `months` payments. */
export function owedAfter(principal: number, ratePct: number, term: number, months: number): number {
  if (months <= 0) return principal;
  if (months >= term) return 0;
  return amortize(principal, ratePct, term).rows[months - 1]?.balance ?? 0;
}
/** Loan balance at the end of each year, first = today. */
export function owedByYear(principal: number, ratePct: number, term: number, extra = 0): number[] {
  const rows = amortize(principal, ratePct, term, { extra }).rows, out = [principal];
  for (let m = 12; m < rows.length + 12; m += 12) out.push(rows[Math.min(m, rows.length) - 1]?.balance ?? 0);
  return out;
}
/** Years money lasts when you take out `perMonth` (first-year dollars, rising with prices). null = more than 60 years. */
export function lasts(start: number, perMonth: number, ratePct: number, inflationPct: number): { months: number | null; byYear: number[] } {
  const r = ratePct / 1200, byYear = [start]; let b = start, w = perMonth;
  for (let m = 1; m <= 720; m++) {
    b = b * (1 + r) - w;
    if (b <= 0) { byYear.push(0); return { months: m, byYear }; }
    if (m % 12 === 0) { byYear.push(round2(b)); w *= 1 + inflationPct / 100; }
  }
  return { months: null, byYear };
}
export { monthlyPayment };
