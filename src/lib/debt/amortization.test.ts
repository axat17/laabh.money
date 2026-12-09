import { describe, expect, it } from 'vitest';
import { amortize, carLoan, homeLoan, monthlyPayment, payoffTime, paymentToBeatInterest, personalLoan, studentLoan, withExtra } from './amortization';
import { monthsPlain, monthYear, money, round2 } from './money';

// independent closed form: balance after k payments B_k = P(1+r)^k - pmt((1+r)^k - 1)/r
const balAfter = (P: number, apr: number, pmt: number, k: number) => { const r = apr / 1200; return P * Math.pow(1 + r, k) - (pmt * (Math.pow(1 + r, k) - 1)) / r; };
// closed form number of payments: n = -ln(1 - P r / pmt) / ln(1+r)
const nPayments = (P: number, apr: number, pmt: number) => { const r = apr / 1200; return -Math.log(1 - (P * r) / pmt) / Math.log(1 + r); };

describe('monthlyPayment', () => {
  it('matches the well-known examples', () => {
    expect(monthlyPayment(300000, 6.5, 360)).toBe(1896.2);
    expect(monthlyPayment(25000, 7, 60)).toBe(495.03); // exact value: the brief's 495.05 is a rounding slip (25000*r/(1-(1+r)^-60) = 495.02996)
    expect(monthlyPayment(200000, 4, 180)).toBe(1479.38);
  });
  it('0% APR is balance / n', () => { expect(monthlyPayment(12000, 0, 48)).toBe(250); expect(monthlyPayment(1000, 0, 3)).toBe(333.33); });
  it('guards bad input', () => { expect(monthlyPayment(0, 5, 12)).toBe(0); expect(monthlyPayment(1000, 5, 0)).toBe(0); });
});

describe('amortize', () => {
  it('30-year loan ends at zero in exactly 360 months, interest = payments - principal', () => {
    const a = amortize(300000, 6.5, 360);
    expect(a.months).toBe(360);
    expect(a.rows.at(-1)!.balance).toBe(0);
    expect(round2(a.totalPaid - 300000)).toBe(a.totalInterest);
    expect(a.totalInterest).toBeCloseTo(382633, -2); // 360*1896.20 - 300000 = 382,632
    expect(a.capped).toBe(false);
  });
  it('first row: interest = balance * r, principal = payment - interest', () => {
    const [r1] = amortize(300000, 6.5, 360).rows;
    expect(r1.interest).toBe(1625);               // 300000 * 0.065 / 12
    expect(r1.principal).toBe(271.2);
    expect(r1.balance).toBe(299728.8);
  });
  it('balance agrees with the closed form at several points', () => {
    const a = amortize(25000, 7, 60);
    for (const k of [1, 12, 30, 59]) expect(Math.abs(a.rows[k - 1].balance - balAfter(25000, 7, 495.03, k))).toBeLessThan(1);
  });
  it('0% APR: no interest, equal parts', () => {
    const a = amortize(1200, 0, 12);
    expect(a.totalInterest).toBe(0); expect(a.months).toBe(12); expect(a.rows.every(r => r.interest === 0 && r.payment === 100)).toBe(true);
  });
  it('rows always add up', () => {
    for (const [P, apr, n] of [[1000, 19.99, 7], [8765.43, 3.25, 37], [50000, 11, 84]] as const) {
      const a = amortize(P, apr, n);
      expect(a.months).toBe(n);
      expect(round2(a.rows.reduce((s, r) => s + r.principal, 0))).toBe(P);
      expect(round2(a.rows.reduce((s, r) => s + r.interest, 0))).toBe(a.totalInterest);
    }
  });
  it('a payment below the interest never pays off (capped)', () => {
    const a = amortize(10000, 24, 12, { payment: 100 });
    expect(a.capped).toBe(true); expect(a.rows.at(-1)!.balance).toBeGreaterThan(10000);
  });
  it('a level payment never leaves a stray cent-sized extra month (many loans)', () => {
    for (const [P, apr, n] of [[300000, 6.5, 360], [25000, 7, 60], [17333.33, 9.99, 48], [1000, 29.99, 12], [250000, 3.125, 180]] as const) {
      expect(amortize(P, apr, n, { payment: monthlyPayment(P, apr, n) }).months).toBe(n);
    }
  });
  it('zero principal gives nothing', () => { expect(amortize(0, 5, 12).months).toBe(0); });
});

describe('extra payments and payoff time', () => {
  it('extra $200 on the 30-year loan saves months and interest', () => {
    const x = withExtra(300000, 6.5, 360, 200);
    expect(x.fast.months).toBeLessThan(360);
    const ex = nPayments(300000, 6.5, 1896.2 + 200);
    expect(Math.abs(x.fast.months - Math.ceil(ex))).toBeLessThanOrEqual(1);
    expect(x.monthsSaved).toBe(360 - x.fast.months);
    expect(x.interestSaved).toBeGreaterThan(80000);
  });
  it('payoffTime matches the closed form for a card', () => {
    const p = payoffTime(5000, 18, 200)!;
    expect(p.months).toBe(Math.ceil(nPayments(5000, 18, 200)));
    expect(p.months * 200 - 5000 - p.totalInterest).toBeLessThan(200); // only the last payment is smaller
    expect(p.totalInterest).toBeGreaterThan((p.months - 1) * 200 - 5000);
  });
  it('payoffTime null when payment is under the interest', () => {
    expect(payoffTime(10000, 24, 200)).toBeNull();      // interest is $200 exactly: balance never drops
    expect(payoffTime(10000, 24, 150)).toBeNull();
    expect(paymentToBeatInterest(10000, 24)).toBe(200.01);
  });
  it('0% card: balance / payment, rounded up', () => { expect(payoffTime(1000, 0, 300)).toEqual({ months: 4, totalInterest: 0 }); });
});

describe('home loan', () => {
  const base = { price: 400000, down: 80000, aprPct: 6.5, years: 30 };
  it('20% down: no PMI, payment = known figure', () => {
    const h = homeLoan({ ...base, down: 100000 });
    expect(h.loan).toBe(300000); expect(h.payment).toBe(1896.2); expect(h.pmiMonthly).toBe(0); expect(h.downPct).toBeCloseTo(0.25);
  });
  it('exactly 20% down: no PMI; just under: PMI', () => {
    expect(homeLoan(base).pmiMonthly).toBe(0);
    const h = homeLoan({ ...base, down: 79999 });
    expect(h.pmiMonthly).toBeGreaterThan(0);
  });
  it('PMI is 0.5% a year of the loan, and stops when the loan is 80% of the price', () => {
    const h = homeLoan({ price: 400000, down: 20000, aprPct: 6.5, years: 30 });
    expect(h.pmiMonthly).toBe(round2((380000 * 0.005) / 12));
    expect(h.pmiMonths).toBeGreaterThan(0); expect(h.pmiMonths).toBeLessThan(130);
    const row = h.schedule.rows[h.pmiMonths - 1];
    expect(row.balance).toBeLessThanOrEqual(320000); expect(h.schedule.rows[h.pmiMonths - 2].balance).toBeGreaterThan(320000);
  });
  it('adds tax, insurance and HOA to the monthly total', () => {
    const h = homeLoan({ ...base, taxYear: 4800, insuranceYear: 1200, hoaMonth: 50 });
    expect(h.monthlyTotal).toBe(round2(h.payment + 400 + 100 + 50));
  });
  it('total cost = down + payments + extras + closing', () => {
    const h = homeLoan({ ...base, taxYear: 3600, closingPct: 3 });
    expect(h.closingCosts).toBe(12000);
    expect(h.totalCost).toBe(round2(80000 + h.totalPaidToLender + 300 * 360 + 12000));
    expect(h.cashToClose).toBe(92000);
  });
  it('down payment larger than the price: no loan', () => { const h = homeLoan({ ...base, down: 500000 }); expect(h.loan).toBe(0); expect(h.payment).toBe(0); });
  it('15 years costs far less interest than 30', () => { expect(homeLoan({ ...base, years: 15 }).totalInterest).toBeLessThan(homeLoan(base).totalInterest / 2); });
});

describe('car, personal, student', () => {
  it('car: tax is added to what you borrow, down payment and trade-in come off', () => {
    const c = carLoan({ price: 30000, down: 3000, tradeIn: 2000, aprPct: 7, months: 60, salesTaxPct: 8 });
    expect(c.tax).toBe(2400); expect(c.financed).toBe(27400);
    expect(c.payment).toBe(monthlyPayment(27400, 7, 60));
    expect(c.totalCost).toBe(round2(c.totalPaid + 5000));
  });
  it('personal loan 25,000 at 7% over 60 months (495.03)', () => { const p = personalLoan({ amount: 25000, aprPct: 7, months: 60 }); expect(p.payment).toBe(495.03); expect(p.totalInterest).toBeCloseTo(4703, -1); });
  it('student: grace interest is added, 0 grace = plain loan', () => {
    const s = studentLoan({ amount: 20000, aprPct: 5, years: 10, graceMonths: 6 });
    expect(s.graceInterest).toBe(500); expect(s.financed).toBe(20500);
    expect(studentLoan({ amount: 20000, aprPct: 5, years: 10 }).payment).toBe(monthlyPayment(20000, 5, 120));
    expect(s.totalInterest).toBe(round2(s.schedule.totalInterest + 500));
  });
});

describe('formatting', () => {
  it('money / months', () => {
    expect(money(1896.2, true)).toBe('$1,896.20'); expect(money(1234.5)).toBe('$1,235'); expect(money(-0)).toBe('$0');
    expect(monthsPlain(38)).toBe('3 yrs 2 mos'); expect(monthsPlain(12)).toBe('1 yr'); expect(monthsPlain(1)).toBe('1 mo'); expect(monthsPlain(0)).toBe('0 mos');
    expect(monthYear(new Date(2026, 10, 15), 3)).toBe('February 2027');
  });
});
