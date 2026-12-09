// Small shared helpers: cent rounding, number formatting (Intl) and plain-words durations.
export const round2 = (x: number): number => Math.round((x + Number.EPSILON) * 100) / 100;
/** Monthly rate from a yearly percent (monthly compounding at APR/12). */
export const monthlyRate = (aprPct: number): number => aprPct / 1200;

const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** $1,234 (whole dollars) or $1,234.56 when `cents`. */
export const money = (n: number, cents = false): string => (cents ? usd2 : usd0).format(Object.is(n, -0) ? 0 : n);
/** Whole dollars when the amount is a round number, otherwise cents. */
export const moneyAuto = (n: number): string => money(n, Math.abs(n - Math.round(n)) > 0.004);
export const pct = (n: number, digits = 1): string => `${new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(n)}%`;

/** 38 -> "3 yrs 2 mos", 12 -> "1 yr", 5 -> "5 mos". */
export function monthsPlain(m: number): string {
  const y = Math.floor(m / 12), r = m % 12;
  const ys = y ? `${y} ${y === 1 ? 'yr' : 'yrs'}` : '';
  const ms = r ? `${r} ${r === 1 ? 'mo' : 'mos'}` : '';
  return [ys, ms].filter(Boolean).join(' ') || '0 mos';
}
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** The month that is `m` months after `from` (a Date). Returns { year, month0 }. */
export function addMonthsTo(from: Date, m: number): { year: number; month0: number } {
  const t = from.getFullYear() * 12 + from.getMonth() + m;
  return { year: Math.floor(t / 12), month0: t % 12 };
}
/** "March 2029" for the month `m` months after `from`. */
export const monthYear = (from: Date, m: number): string => { const d = addMonthsTo(from, m); return `${MONTH_NAMES[d.month0]} ${d.year}`; };
