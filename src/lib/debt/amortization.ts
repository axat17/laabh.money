// Standard loan maths. Interest is charged monthly at APR/12 on the balance. Every amount is rounded to cents each month.
import { monthlyRate, round2 } from './money';

export const MAX_MONTHS = 600;

/** Level monthly payment that pays a loan off exactly (rounded to cents). 0% APR = principal / months. */
export function monthlyPayment(principal: number, aprPct: number, months: number): number {
  if (!(principal > 0) || !(months > 0)) return 0;
  const r = monthlyRate(aprPct);
  if (r === 0) return round2(principal / months);
  return round2((principal * r) / (1 - Math.pow(1 + r, -months)));
}

export interface AmortRow { month: number; payment: number; interest: number; principal: number; balance: number }
export interface Amortization {
  payment: number;            // the regular monthly payment (without extra)
  rows: AmortRow[];
  months: number;             // months until the balance is zero
  totalInterest: number;
  totalPaid: number;
  /** true when the payment never covers the interest within the cap */
  capped: boolean;
}

/**
 * Month-by-month schedule. `payment` defaults to the level payment for `months`; `extra` is added every month.
 * The last payment is smaller (it only clears what is left). Stops at `cap` months.
 */
export function amortize(principal: number, aprPct: number, months: number, opts: { payment?: number; extra?: number; cap?: number } = {}): Amortization {
  const payment = opts.payment ?? monthlyPayment(principal, aprPct, months);
  const extra = Math.max(0, opts.extra ?? 0);
  const cap = opts.cap ?? Math.max(months, MAX_MONTHS);
  const r = monthlyRate(aprPct);
  const rows: AmortRow[] = [];
  let bal = round2(principal), totalInterest = 0, totalPaid = 0;
  while (bal > 0 && rows.length < cap) {
    const interest = round2(bal * r);
    const owed = round2(bal + interest);
    // On the planned last month the final payment absorbs the few cents of rounding.
    const last = extra === 0 && rows.length + 1 === months && Math.abs(owed - payment) <= Math.max(1, payment * 0.01);
    const pay = last ? owed : Math.min(round2(payment + extra), owed);
    const princ = round2(pay - interest);
    bal = round2(bal - princ);
    totalInterest = round2(totalInterest + interest); totalPaid = round2(totalPaid + pay);
    rows.push({ month: rows.length + 1, payment: pay, interest, principal: princ, balance: Math.max(0, bal) });
    if (rows.length > 1 && bal >= rows[rows.length - 2].balance && pay <= interest) break; // never shrinking
  }
  return { payment, rows, months: rows.length, totalInterest, totalPaid, capped: bal > 0 };
}

/** What paying `extra` more each month does to a loan. */
export function withExtra(principal: number, aprPct: number, months: number, extra: number) {
  const base = amortize(principal, aprPct, months);
  const fast = amortize(principal, aprPct, months, { extra });
  return { base, fast, monthsSaved: Math.max(0, base.months - fast.months), interestSaved: Math.max(0, round2(base.totalInterest - fast.totalInterest)) };
}

/** Months to clear `balance` paying `payment` each month; null when the payment never beats the interest. Also the interest paid. */
export function payoffTime(balance: number, aprPct: number, payment: number): { months: number; totalInterest: number } | null {
  const a = amortize(balance, aprPct, Number.MAX_SAFE_INTEGER, { payment, cap: MAX_MONTHS * 2 });
  if (a.capped) return null;
  return { months: a.months, totalInterest: a.totalInterest };
}
/** The smallest payment that beats the first month's interest (one cent more than the interest). */
export const paymentToBeatInterest = (balance: number, aprPct: number): number => round2(round2(balance * monthlyRate(aprPct)) + 0.01);

// ---------------------------------------------------------------- loan calculators
/** Banks ask for private mortgage insurance (PMI) when the down payment is under 20%. */
export const PMI_DOWN_THRESHOLD = 0.2;
/** Estimated PMI: 0.5% of the loan a year (a middle-of-the-road guess). Dropped once the loan is 80% of the price or less. */
export const PMI_YEARLY_RATE = 0.005;

export interface HomeInput { price: number; down: number; aprPct: number; years: number; taxYear?: number; insuranceYear?: number; hoaMonth?: number; closingPct?: number; pmiYearlyPct?: number }
export interface HomeResult {
  loan: number; downPct: number; payment: number; pmiMonthly: number; pmiMonths: number; taxMonthly: number; insuranceMonthly: number; hoaMonthly: number;
  monthlyTotal: number; totalInterest: number; totalPaidToLender: number; totalCost: number; closingCosts: number; cashToClose: number;
  months: number; schedule: Amortization;
}
export function homeLoan(i: HomeInput): HomeResult {
  const price = Math.max(0, i.price), down = Math.min(Math.max(0, i.down), price);
  const loan = round2(price - down), months = Math.round(i.years * 12);
  const downPct = price > 0 ? down / price : 0;
  const payment = monthlyPayment(loan, i.aprPct, months);
  const schedule = amortize(loan, i.aprPct, months, { payment });
  const pmiMonthly = downPct < PMI_DOWN_THRESHOLD && loan > 0 ? round2((loan * (i.pmiYearlyPct ?? PMI_YEARLY_RATE)) / 12) : 0;
  // PMI is charged until the balance reaches 80% of the price.
  const target = price * (1 - PMI_DOWN_THRESHOLD);
  const pmiMonths = pmiMonthly ? (schedule.rows.findIndex(r => r.balance <= target) + 1 || schedule.months) : 0;
  const taxMonthly = round2((i.taxYear ?? 0) / 12), insuranceMonthly = round2((i.insuranceYear ?? 0) / 12), hoaMonthly = round2(i.hoaMonth ?? 0);
  const monthlyTotal = round2(payment + pmiMonthly + taxMonthly + insuranceMonthly + hoaMonthly);
  const closingCosts = round2(price * ((i.closingPct ?? 0) / 100));
  const extrasTotal = round2((taxMonthly + insuranceMonthly + hoaMonthly) * schedule.months + pmiMonthly * pmiMonths);
  return {
    loan, downPct, payment, pmiMonthly, pmiMonths, taxMonthly, insuranceMonthly, hoaMonthly, monthlyTotal,
    totalInterest: schedule.totalInterest, totalPaidToLender: schedule.totalPaid,
    totalCost: round2(down + schedule.totalPaid + extrasTotal + closingCosts), closingCosts, cashToClose: round2(down + closingCosts), months: schedule.months, schedule,
  };
}

export interface CarInput { price: number; down: number; tradeIn: number; aprPct: number; months: number; salesTaxPct?: number }
export interface SimpleLoanResult { financed: number; payment: number; totalInterest: number; totalPaid: number; totalCost: number; months: number; schedule: Amortization }
/** Sales tax is charged on the price and added to what you borrow (down payment and trade-in come off after). */
export function carLoan(i: CarInput): SimpleLoanResult & { tax: number } {
  const tax = round2(Math.max(0, i.price) * ((i.salesTaxPct ?? 0) / 100));
  const financed = Math.max(0, round2(i.price + tax - Math.max(0, i.down) - Math.max(0, i.tradeIn)));
  const schedule = amortize(financed, i.aprPct, i.months);
  return { tax, financed, payment: schedule.payment, totalInterest: schedule.totalInterest, totalPaid: schedule.totalPaid, totalCost: round2(schedule.totalPaid + Math.max(0, i.down) + Math.max(0, i.tradeIn)), months: schedule.months, schedule };
}
export interface PersonalInput { amount: number; aprPct: number; months: number }
export function personalLoan(i: PersonalInput): SimpleLoanResult {
  const schedule = amortize(i.amount, i.aprPct, i.months);
  return { financed: i.amount, payment: schedule.payment, totalInterest: schedule.totalInterest, totalPaid: schedule.totalPaid, totalCost: schedule.totalPaid, months: schedule.months, schedule };
}
export interface StudentInput { amount: number; aprPct: number; years: number; graceMonths?: number }
/** Interest grows while you are in school or the grace period (simple interest), then is added to the loan. */
export function studentLoan(i: StudentInput): SimpleLoanResult & { graceInterest: number } {
  const graceInterest = round2(i.amount * (i.aprPct / 100) * ((i.graceMonths ?? 0) / 12));
  const financed = round2(i.amount + graceInterest);
  const schedule = amortize(financed, i.aprPct, Math.round(i.years * 12));
  return { graceInterest, financed, payment: schedule.payment, totalInterest: round2(schedule.totalInterest + graceInterest), totalPaid: schedule.totalPaid, totalCost: schedule.totalPaid, months: schedule.months, schedule };
}
