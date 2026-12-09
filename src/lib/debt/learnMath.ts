// Tiny live examples for the Learn pages. Pure: inputs in, plain sentences out.
import { amortize, monthlyPayment } from './amortization';
import { money, monthsPlain, pct, round2 } from './money';
import { balanceTransfer, compare } from './payoff';
import { utilization } from './utilization';
import type { WidgetId } from './learnTypes';

type V = Record<string, number>;
export interface WidgetOut { headline: string; lines: string[] }

/** The APR that makes the payments (computed on the full loan) cost the same as the loan net of fees. Bisection. */
export function effectiveApr(amount: number, ratePct: number, fees: number, months: number): number {
  const pay = monthlyPayment(amount, ratePct, months);
  const net = amount - fees;
  if (net <= 0 || pay <= 0) return ratePct;
  const pv = (r: number) => (r === 0 ? pay * months : (pay * (1 - Math.pow(1 + r, -months))) / r);
  let lo = 0, hi = 1;
  for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (pv(mid) > net) lo = mid; else hi = mid; }
  return ((lo + hi) / 2) * 1200;
}
/** Minimum-payment rule used in the example: the bigger of $25 or 2% of the balance (never more than what is owed). */
export function minimumTrap(balance: number, aprPct: number, extra: number) {
  let b = round2(balance), months = 0, interest = 0;
  while (b > 0 && months < 1200) {
    const i = round2(b * aprPct / 1200);
    const pay = Math.min(round2(Math.max(25, b * 0.02) + extra), round2(b + i));
    if (pay <= i && months > 0 && b >= balance) { return { months: null, interest: null }; }
    b = round2(b + i - pay); interest = round2(interest + i); months++;
  }
  return { months, interest };
}

export function widgetOut(id: WidgetId, v: V): WidgetOut {
  switch (id) {
    case 'apr': {
      const n = 36, apr = effectiveApr(v.amount, v.rate, v.fees, n);
      return { headline: `APR ${pct(apr, 2)}`, lines: [`The interest rate is ${pct(v.rate, 2)}.`, `With ${money(v.fees)} of fees on a 3-year loan, the full yearly cost is about ${pct(apr, 2)}.`] };
    }
    case 'cardinterest': {
      const month = round2(v.balance * v.apr / 1200), day = round2(v.balance * v.apr / 36500);
      return { headline: `${money(month, true)} a month`, lines: [`About ${money(day, true)} of interest is added each day.`, 'Paid in full by the due date, new buys usually cost $0 in interest.'] };
    }
    case 'mintrap': {
      const t = minimumTrap(v.balance, v.apr, v.extra);
      if (t.months == null) return { headline: 'It never ends', lines: ['At this payment the interest is bigger than what you pay.'] };
      return { headline: monthsPlain(t.months), lines: [`You would pay ${money(t.interest!)} in interest on a ${money(v.balance)} balance.`, `That is ${money(round2(v.balance + t.interest!))} in all. (Payment: the bigger of $25 or 2% of the balance${v.extra ? `, plus ${money(v.extra)}` : ''}.)`] };
    }
    case 'simplecompound': {
      const simple = round2(v.amount * (1 + v.rate / 100 * v.years)), comp = round2(v.amount * Math.pow(1 + v.rate / 100, v.years));
      return { headline: `${money(round2(comp - simple), true)} more`, lines: [`Simple interest: ${money(simple)} after ${v.years} years.`, `Compound interest (yearly): ${money(comp)}.`] };
    }
    case 'fixedvar': {
      const n = Math.round(v.years * 12), a = monthlyPayment(v.amount, v.rate, n), b = monthlyPayment(v.amount, v.rate + v.rise, n);
      return { headline: `${money(round2(b - a), true)} more a month`, lines: [`At ${pct(v.rate, 2)} the payment is ${money(a, true)}.`, `If the rate rises to ${pct(v.rate + v.rise, 2)}, it becomes ${money(b, true)}.`] };
    }
    case 'amort': {
      const a = amortize(v.amount, v.rate, Math.round(v.years * 12)), first = a.rows[0], mid = a.rows[Math.floor(a.rows.length / 2)];
      if (!first) return { headline: '', lines: [] };
      return { headline: `${Math.round(first.interest / a.payment * 100)}% interest at first`, lines: [`Payment ${money(a.payment, true)}. In month 1, ${money(first.interest, true)} is interest and ${money(first.principal, true)} lowers the loan.`, `Halfway through, ${money(mid.interest, true)} is interest and ${money(mid.principal, true)} lowers the loan.`] };
    }
    case 'avalsnow': {
      const c = compare([{ id: 'a', name: 'Card A', balance: 6000, aprPct: 24, minPayment: 150 }, { id: 'b', name: 'Card B', balance: 1500, aprPct: 15, minPayment: 40 }, { id: 'c', name: 'Loan', balance: 9000, aprPct: 7, minPayment: 220 }], v.extra);
      return { headline: `Avalanche ${money(c.avalanche.totalInterest)} · Snowball ${money(c.snowball.totalInterest)}`, lines: [`Interest paid, with ${money(v.extra)} extra a month on $6,000 at 24%, $1,500 at 15% and $9,000 at 7%.`, `Avalanche is done in ${monthsPlain(c.avalanche.months)}. Snowball is done in ${monthsPlain(c.snowball.months)}.`] };
    }
    case 'util': {
      const u = utilization(v.balance, v.limit);
      return u ? { headline: `${Math.round(u.pct)}% used · ${u.label}`, lines: [u.note, `That is ${money(v.balance)} of ${money(v.limit)}.`] } : { headline: '', lines: [] };
    }
    case 'pmi': {
      const loan = v.price * (1 - v.down / 100);
      if (v.down >= 20) return { headline: 'No PMI', lines: ['With 20% or more down, lenders usually do not ask for it.'] };
      return { headline: `About ${money(round2(loan * 0.005 / 12))} a month`, lines: [`On a ${money(loan)} loan, a half-percent-a-year guess is ${money(round2(loan * 0.005))} a year.`, `It can usually stop when you owe ${money(v.price * 0.8)} or less.`] };
    }
    case 'points': {
      const n = 360, cost = v.loan * 0.01, p1 = monthlyPayment(v.loan, 6.5, n), p2 = monthlyPayment(v.loan, 6.5 - v.save, n), save = round2(p1 - p2);
      return { headline: save > 0 ? `Pays off in ${monthsPlain(Math.ceil(cost / save))}` : 'No savings', lines: [`One point costs ${money(cost)}.`, `It lowers a 6.5% payment by ${money(save, true)} a month.`] };
    }
    case 'transfer': {
      const t = balanceTransfer({ balance: v.balance, currentAprPct: 24, payment: v.pay, feePct: v.fee, introMonths: v.intro, newAprPct: 24 });
      if (t.saves == null) return { headline: 'Moving may help', lines: ['At this payment, keeping the balance on the 24% card never ends.'] };
      return { headline: t.saves >= 0 ? `Saves ${money(t.saves)}` : `Costs ${money(-t.saves)} more`, lines: [`Fee: ${money(t.move.fee)}. Interest if you move: ${money(t.move.interest)}. Interest if you stay at 24%: ${money(t.keep.interest)}.`, `(Example: after the low-rate months the new card is also 24%.)`] };
    }
    case 'gooddebt': {
      const p = monthlyPayment(v.amount, v.rate, Math.round(v.years * 12)), a = amortize(v.amount, v.rate, Math.round(v.years * 12));
      return { headline: `${money(a.totalInterest)} of interest`, lines: [`${money(v.amount)} at ${pct(v.rate, 2)} for ${v.years} years: ${money(p, true)} a month.`] };
    }
    case 'score': {
      const u = utilization(v.balance, v.limit);
      return { headline: u ? `Cards ${Math.round(u.pct)}% used · ${u.label}` : '', lines: ['Roughly: paying on time counts most, then how much you owe, then how long you have had credit. New applications and the mix of credit count less.'] };
    }
  }
}

