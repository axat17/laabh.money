import { describe, expect, it } from 'vitest';
import { balanceTransfer, compare, priorityOrder, simulate, underwaterDebts, type DebtInput } from './payoff';
import { amortize, monthlyPayment } from './amortization';
import { round2 } from './money';
import { balanceForUtil, overallUtilization, utilBand, utilization } from './utilization';
import { totals } from './summary';
import { debtEvents, nextDueDate, planDebtNotifications } from './reminders';
import type { Debt } from './types';

const d = (id: string, balance: number, aprPct: number, minPayment: number): DebtInput => ({ id, name: id.toUpperCase(), balance, aprPct, minPayment });
const nPay = (P: number, apr: number, pmt: number) => { const r = apr / 1200; return -Math.log(1 - (P * r) / pmt) / Math.log(1 + r); };

describe('single debt equals closed form', () => {
  it('one card, minimums only', () => {
    const p = simulate([d('a', 5000, 18, 200)], 0, 'minimums');
    expect(p.months).toBe(Math.ceil(nPay(5000, 18, 200)));
    expect(p.payoffMonth.a).toBe(p.months);
    expect(p.rows.at(-1)!.balance).toBe(0);
  });
  it('simulate agrees with amortize for one loan with a level payment', () => {
    const pay = monthlyPayment(20000, 6, 48);
    const a = amortize(20000, 6, 48, { payment: pay });
    const s = simulate([d('car', 20000, 6, pay)], 0, 'avalanche');
    expect(s.months).toBe(a.months); expect(s.totalInterest).toBe(a.totalInterest);
  });
  it('extra money on one debt = payment + extra', () => {
    const s = simulate([d('a', 5000, 18, 200)], 100, 'avalanche');
    expect(s.months).toBe(Math.ceil(nPay(5000, 18, 300)));
  });
});

describe('ordering', () => {
  const debts = [d('big', 9000, 10, 200), d('mid', 3000, 22, 90), d('small', 500, 15, 25), d('tie', 3000, 22, 60)];
  it('avalanche: highest rate first; tie -> smaller balance, then list order', () => {
    expect(priorityOrder(debts, 'avalanche').map(x => x.id)).toEqual(['mid', 'tie', 'small', 'big']);
    expect(priorityOrder([d('x', 100, 20, 5), d('y', 50, 20, 5)], 'avalanche').map(x => x.id)).toEqual(['y', 'x']);
  });
  it('snowball: smallest balance first; tie -> higher rate', () => {
    expect(priorityOrder(debts, 'snowball').map(x => x.id)).toEqual(['small', 'mid', 'tie', 'big']);
    expect(priorityOrder([d('x', 100, 10, 5), d('y', 100, 20, 5)], 'snowball').map(x => x.id)).toEqual(['y', 'x']);
  });
  it('0% APR debts go last for avalanche', () => { expect(priorityOrder([d('z', 100, 0, 5), d('a', 900, 5, 5)], 'avalanche')[0].id).toBe('a'); });
});

describe('rollover (snowball effect)', () => {
  const two = [d('a', 1000, 0, 100), d('b', 3000, 0, 100)];
  it('0% APR, no extra: with rollover the total is balance / total budget', () => {
    const s = simulate(two, 0, 'snowball');
    // 200/month while both open: A gone in month 10 (1000/100); B has 2000 left and then gets 200/month: 10 more months
    expect(s.payoffMonth.a).toBe(10); expect(s.payoffMonth.b).toBe(20); expect(s.months).toBe(20); expect(s.totalInterest).toBe(0);
    expect(s.totalPaid).toBe(4000);
  });
  it('minimums only does NOT roll over: B takes 30 months', () => {
    const m = simulate(two, 0, 'minimums');
    expect(m.payoffMonth.a).toBe(10); expect(m.payoffMonth.b).toBe(30); expect(m.months).toBe(30);
  });
  it('extra money: 0% APR finishes in total/budget months (rounded up)', () => {
    const s = simulate(two, 100, 'avalanche');
    expect(s.months).toBe(Math.ceil(4000 / 300));
  });
  it('leftover from a paid-off debt in its last month spills to the next debt', () => {
    const s = simulate([d('a', 150, 0, 100), d('b', 1000, 0, 100)], 0, 'snowball');
    // month1: a 100, b 100 -> a 50, b 900. month2: a needs 50, budget 200 -> a 50, b gets 150 -> 750
    expect(s.rows[1].balances).toEqual({ a: 0, b: 750 });
  });
  it('budget stays constant while debts are open', () => {
    const s = simulate([d('a', 1000, 12, 50), d('b', 4000, 20, 100)], 50, 'avalanche');
    for (const r of s.rows.slice(0, s.payoffMonth.a! - 1)) expect(r.payment).toBe(200);
  });
});

describe('avalanche vs snowball vs minimums', () => {
  const debts = [d('card1', 8000, 24.99, 200), d('card2', 1200, 15.99, 35), d('loan', 12000, 6.5, 250)];
  it('avalanche never costs more interest than snowball, both beat minimums', () => {
    for (const extra of [0, 50, 100, 400]) {
      const c = compare(debts, extra);
      expect(c.avalanche.totalInterest).toBeLessThanOrEqual(c.snowball.totalInterest);
      expect(c.avalanche.totalInterest).toBeLessThanOrEqual(c.minimums.totalInterest);
      expect(c.avalanche.months).toBeLessThanOrEqual(c.minimums.months);
    }
  });
  it('with rollover but no extra, avalanche still beats minimums only', () => {
    const c = compare(debts, 0);
    expect(c.interestSaved.avalanche).toBeGreaterThan(0);
    expect(c.interestSaved.minimums).toBe(0);
  });
  it('total paid = principal + interest, to the cent', () => {
    const s = simulate(debts, 150, 'snowball');
    expect(s.totalPaid).toBe(round2(21200 + s.totalInterest));
  });
  it('minimums-only ignores the extra', () => { expect(simulate(debts, 500, 'minimums').months).toBe(simulate(debts, 0, 'minimums').months); });
  it('payoff order is by month; each debt has a month', () => {
    const s = simulate(debts, 100, 'avalanche');
    const months = s.order.map(o => o.month!);
    expect(months).toEqual([...months].sort((a, b) => a - b));
    expect(s.order.map(o => o.id)).toContain('loan');
  });
  it('hand-checked first month (avalanche, $100 extra)', () => {
    const s = simulate(debts, 100, 'avalanche');
    const r1 = s.rows[0];
    // interest: 8000*.2499/12=166.60 ; 1200*.1599/12=15.99 ; 12000*.065/12=65.00
    expect(r1.interest).toBe(round2(166.6 + 15.99 + 65));
    expect(r1.payment).toBe(200 + 35 + 250 + 100);
    expect(r1.balances.card1).toBe(round2(8000 + 166.6 - 300));
    expect(r1.balances.card2).toBe(round2(1200 + 15.99 - 35));
  });
});

describe('verdict', () => {
  it('recommends avalanche and mentions snowball when it costs under $150 more', () => {
    const c = compare([d('a', 1000, 20, 40), d('b', 900, 19, 40)], 100);
    expect(c.recommended).toBe('avalanche');
    expect(c.snowballExtraCost).toBeLessThan(150);
    expect(c.verdict).toMatch(/Snowball costs just \$\d+ more and gives faster wins/);
  });
  it('says avalanche saves the most when snowball costs a lot more', () => {
    const c = compare([d('big', 20000, 29, 500), d('tiny', 300, 5, 25), d('mid', 2500, 8, 60)], 200);
    expect(c.snowballExtraCost).toBeGreaterThanOrEqual(150);
    expect(c.verdict).toMatch(/highest rate first saves you the most/);
  });
  it('one debt: same either way', () => { expect(compare([d('a', 1000, 20, 40)], 50).verdict).toMatch(/cost the same/); });
});

describe('edge cases', () => {
  it('payment below interest: warns and reports the minimum needed, hits the 600-month cap', () => {
    const debts = [d('trap', 10000, 24, 150)];
    const u = underwaterDebts(debts);
    expect(u).toEqual([{ id: 'trap', name: 'TRAP', interest: 200, minNeeded: 200.01 }]);
    const s = simulate(debts, 0, 'minimums');
    expect(s.capped).toBe(true); expect(s.months).toBe(600); expect(s.payoffMonth.trap).toBeNull(); expect(s.remaining).toBeGreaterThan(10000);
  });
  it('extra money can rescue an underwater debt', () => {
    const s = simulate([d('trap', 10000, 24, 150)], 300, 'avalanche');
    expect(s.capped).toBe(false); expect(s.months).toBe(Math.ceil(nPay(10000, 24, 450)));
  });
  it('0% APR and zero balances', () => {
    const s = simulate([d('z', 0, 20, 25), d('a', 600, 0, 100)], 0, 'avalanche');
    expect(s.months).toBe(6); expect(s.totalInterest).toBe(0); expect(s.payoffMonth.z).toBe(0);
    expect(simulate([], 100, 'avalanche').months).toBe(0);
    expect(simulate([d('z', 0, 20, 25)], 100, 'snowball').rows).toEqual([]);
  });
  it('tiny last payment does not overpay', () => {
    const s = simulate([d('a', 100, 12, 60)], 0, 'avalanche');
    expect(s.months).toBe(2); expect(s.rows[1].payment).toBe(round2(s.rows[0].balance * 1.01));
  });
  it('a debt with a 0 minimum and a balance stays open without crashing', () => {
    const s = simulate([d('a', 500, 0, 0), d('b', 500, 0, 100)], 0, 'snowball');
    expect(s.payoffMonth.a).toBe(s.payoffMonth.b! + Math.ceil(500 / 100)); // b done in 5; then a gets b's 100
  });
});

describe('balance transfer', () => {
  it('0% intro for 12 months with 3% fee beats keeping a 24% card', () => {
    const t = balanceTransfer({ balance: 6000, currentAprPct: 24, payment: 250, feePct: 3, introMonths: 12, newAprPct: 26 });
    expect(t.move.fee).toBe(180);
    expect(t.keep.months).toBe(Math.ceil(nPay(6000, 24, 250)));
    expect(t.saves).toBeGreaterThan(0); expect(t.worthIt).toBe(true);
    // intro months: balance falls by exactly the payment each month (0% interest)
    expect(t.move.interest).toBeLessThan(t.keep.interest);
  });
  it('fully paid inside the intro: only the fee is the cost', () => {
    const t = balanceTransfer({ balance: 1200, currentAprPct: 20, payment: 200, feePct: 5, introMonths: 12, newAprPct: 25 });
    expect(t.introPaidOff).toBe(true); expect(t.move.interest).toBe(0); expect(t.move.fee).toBe(60); expect(t.move.months).toBe(Math.ceil(1260 / 200));
  });
  it('a big fee and a short intro is not worth it', () => {
    const t = balanceTransfer({ balance: 5000, currentAprPct: 6, payment: 500, feePct: 5, introMonths: 3, newAprPct: 20 });
    expect(t.worthIt).toBe(false); expect(t.saves!).toBeLessThan(0);
  });
  it('keep payment under the interest: saves is null but moving is possible', () => {
    const t = balanceTransfer({ balance: 10000, currentAprPct: 30, payment: 200, feePct: 3, introMonths: 18, newAprPct: 20 });
    expect(t.keep.months).toBeNull(); expect(t.saves).toBeNull(); expect(t.worthIt).toBe(true);
  });
});

describe('utilization', () => {
  it('band edges', () => {
    expect(utilBand(0)).toBe('great'); expect(utilBand(9.99)).toBe('great'); expect(utilBand(10)).toBe('good'); expect(utilBand(29.9)).toBe('good');
    expect(utilBand(30)).toBe('fair'); expect(utilBand(49.9)).toBe('fair'); expect(utilBand(50)).toBe('high'); expect(utilBand(120)).toBe('high');
  });
  it('percent and no-limit handling', () => {
    expect(utilization(2500, 10000)!.pct).toBe(25); expect(utilization(100, 0)).toBeNull(); expect(utilization(100, -5)).toBeNull();
    expect(balanceForUtil(10000, 30)).toBe(3000);
  });
  const card = (id: string, balance: number, limit?: number): Debt => ({ id, name: id, type: 'card', balance, aprPct: 20, minPayment: 25, limit });
  it('overall uses only cards with a limit', () => {
    const o = overallUtilization([card('a', 1000, 5000), card('b', 500, 5000), card('c', 9999), { ...card('l', 8000, 1000), type: 'car' }]);
    expect(o!.pct).toBe(15); expect(o!.band).toBe('good');
    expect(overallUtilization([card('c', 100)])).toBeNull();
  });
  it('words never shame', () => { for (const p of [5, 20, 40, 90]) expect(utilization(p, 100)!.label + utilization(p, 100)!.note).not.toMatch(/bad|poor|terrible|irresponsible/i); });
});

describe('totals and reminders', () => {
  const debts: Debt[] = [
    { id: '1', name: 'Visa', type: 'card', balance: 1000, aprPct: 20, minPayment: 35, dueDay: 5, remind: true },
    { id: '2', name: 'Car', type: 'car', balance: 3000, aprPct: 4, minPayment: 300, dueDay: 31 > 28 ? 28 : 28 },
  ];
  it('weighted average rate', () => { const t = totals(debts); expect(t.owed).toBe(4000); expect(t.minimums).toBe(335); expect(t.avgRatePct).toBeCloseTo((1000 * 20 + 3000 * 4) / 4000); expect(totals([]).avgRatePct).toBe(0); });
  it('next due date rolls to next month / next year', () => {
    expect(nextDueDate(5, new Date(2026, 10, 3))).toBe('2026-11-05'); expect(nextDueDate(5, new Date(2026, 10, 5))).toBe('2026-11-05');
    expect(nextDueDate(5, new Date(2026, 10, 6))).toBe('2026-12-05'); expect(nextDueDate(5, new Date(2026, 11, 6))).toBe('2027-01-05');
  });
  it('only debts with "Remind me" and a due day make events and notifications', () => {
    const ev = debtEvents(debts, new Date(2026, 10, 6));
    expect(ev).toHaveLength(1); expect(ev[0].rrule).toBe('FREQ=MONTHLY'); expect(ev[0].summary).toContain('Visa');
    const n = planDebtNotifications(debts, new Date(2026, 10, 6, 12));
    expect(n.length).toBe(3); expect(n[0].at.getDate()).toBe(3); expect(n[0].at.getHours()).toBe(9); expect(new Set(n.map(x => x.id)).size).toBe(3);
  });
});

describe('one-time payment', () => {
  const debts = [{ id: 'a', name: 'A', balance: 5000, aprPct: 24, minPayment: 150 }, { id: 'b', name: 'B', balance: 2000, aprPct: 10, minPayment: 50 }];
  it('lowers interest, lands in its month, and never touches the minimums baseline', () => {
    const plain = compare(debts, 50), once = compare(debts, 50, { month: 3, amount: 1000 });
    expect(once.avalanche.rows[2].payment).toBe(plain.avalanche.rows[2].payment + 1000);
    expect(once.avalanche.rows[1]).toEqual(plain.avalanche.rows[1]);
    expect(once.avalanche.totalInterest).toBeLessThan(plain.avalanche.totalInterest);
    expect(once.minimums).toEqual(plain.minimums);
  });
  it('never pays more than is owed', () => {
    const p = compare(debts, 0, { month: 1, amount: 999999 }).snowball;
    expect(p.months).toBe(1); expect(p.totalPaid).toBeCloseTo(7000 + p.totalInterest, 2);
  });
});
