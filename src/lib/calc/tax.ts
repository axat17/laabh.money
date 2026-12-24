// 2027 federal tax figures (IRS Rev. Proc. 2026-35, SSA and IRS retirement limits), gathered from published summaries on 2026-12-24.
// The two middle head-of-household lines (24% and 32%) follow the same 3.2% rise as the rest and could be off by about $50.
export type Filing = 'single' | 'joint' | 'head';
export const FILING: [Filing, string][] = [['single', 'Single'], ['joint', 'Married, together'], ['head', 'Head of household']];
export const TAX_YEAR = 2027;
export const LIMITS = { k401: 25500, k401Catch: 8500, ira: 7500, iraCatch: 1100 };
export const FICA = { wageBase: 192300, social: 0.062, medicare: 0.0145, extra: 0.009, extraOver: { single: 200000, joint: 250000, head: 200000 } };
export const STANDARD: Record<Filing, number> = { single: 16600, joint: 33200, head: 24925 };
export const RATES = [10, 12, 22, 24, 32, 35, 37];
/** Top of each bracket; the last rate has no top. */
export const TOPS: Record<Filing, number[]> = {
  single: [12800, 52025, 109125, 208325, 264550, 661375],
  joint: [25600, 104050, 218250, 416650, 529100, 793650],
  head: [18250, 69650, 109100, 208300, 264550, 661350],
};
/** Federal income tax on income after pre-tax savings. Uses the standard deduction unless write-offs are bigger. */
export function federalTax(income: number, f: Filing, writeOffs = 0): number {
  let left = Math.max(0, income - Math.max(STANDARD[f], writeOffs)), low = 0, tax = 0;
  RATES.forEach((r, i) => { const room = (TOPS[f][i] ?? Infinity) - low, part = Math.min(left, room); tax += part * r / 100; left -= part; low = TOPS[f][i] ?? low; });
  return tax;
}
/** Social Security and Medicare taken from a paycheck. */
export const workerTax = (wages: number, f: Filing) => Math.min(wages, FICA.wageBase) * FICA.social + wages * FICA.medicare + Math.max(0, wages - FICA.extraOver[f]) * FICA.extra;
