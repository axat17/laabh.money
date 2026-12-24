// Payoff plans for many debts. Interest: monthly compounding at APR/12 (real cards compound daily, so results are close estimates).
// The total monthly budget stays fixed (all minimums + extra), so when a debt is paid off its minimum "rolls over" to the next one.
import { MAX_MONTHS } from './amortization';
import { monthlyRate, round2 } from './money';

export type Method = 'avalanche' | 'snowball' | 'minimums';
export interface DebtInput { id: string; name: string; balance: number; aprPct: number; minPayment: number }
export interface MonthRow { month: number; payment: number; interest: number; principal: number; balance: number; balances: Record<string, number> }
export interface PlanResult {
  method: Method;
  months: number;                          // months until every debt is zero (or MAX_MONTHS)
  capped: boolean;                         // true when not debt-free within MAX_MONTHS
  totalInterest: number;
  totalPaid: number;
  payoffMonth: Record<string, number | null>;  // per debt: month it hits zero (null = not within the cap)
  order: { id: string; name: string; month: number | null }[];  // by payoff month (never-paid last)
  rows: MonthRow[];
  remaining: number;                       // balance left when capped
}

/** One extra payment in one month (a tax refund, a bonus): goes to the next debt in line on top of everything else. */
export interface OneTime { month: number; amount: number }

const EPS = 0.005;

/** Order in which extra money is aimed. Avalanche: highest rate first (ties: smaller balance). Snowball: smallest balance first (ties: higher rate). */
export function priorityOrder(debts: DebtInput[], method: Method): DebtInput[] {
  const idx = new Map(debts.map((d, i) => [d.id, i]));
  const cmp = (a: DebtInput, b: DebtInput) => {
    if (method === 'avalanche') return b.aprPct - a.aprPct || a.balance - b.balance || idx.get(a.id)! - idx.get(b.id)!;
    if (method === 'snowball') return a.balance - b.balance || b.aprPct - a.aprPct || idx.get(a.id)! - idx.get(b.id)!;
    return idx.get(a.id)! - idx.get(b.id)!;
  };
  return [...debts].sort(cmp);
}

export function simulate(input: DebtInput[], extra: number, method: Method, cap = MAX_MONTHS, once?: OneTime): PlanResult {
  const debts = input.filter(d => d.balance > EPS);
  const bal: Record<string, number> = Object.fromEntries(debts.map(d => [d.id, round2(d.balance)]));
  const payoffMonth: Record<string, number | null> = Object.fromEntries(input.map(d => [d.id, d.balance > EPS ? null : 0]));
  const prio = priorityOrder(debts, method);
  const budget = round2(debts.reduce((s, d) => s + d.minPayment, 0) + (method === 'minimums' ? 0 : Math.max(0, extra)));
  const rows: MonthRow[] = [];
  let totalInterest = 0, totalPaid = 0;
  let open = debts.length;
  while (open > 0 && rows.length < cap) {
    const month = rows.length + 1;
    let interestM = 0, paidM = 0;
    const owed: Record<string, number> = {};
    for (const d of debts) if (bal[d.id] > EPS) { const i = round2(bal[d.id] * monthlyRate(d.aprPct)); owed[d.id] = round2(bal[d.id] + i); interestM = round2(interestM + i); }
    let pool = round2(budget + (once && once.month === month && method !== 'minimums' ? Math.max(0, once.amount) : 0));
    const pay: Record<string, number> = {};
    // 1) minimums on everything still open
    for (const d of debts) if (owed[d.id] !== undefined) { let p = Math.min(d.minPayment, owed[d.id]);
      // A level loan payment is rounded to cents, so a few dollars can be left at the end: the last payment clears them (like a lender's final payment).
      if (owed[d.id] > p && owed[d.id] - p <= Math.max(1, d.minPayment * 0.01)) p = owed[d.id];
      pay[d.id] = p; pool = round2(pool - p); }
    // 2) rolled-over and extra money, in priority order (minimums-only keeps each debt on its own minimum)
    if (method !== 'minimums') {
      for (const d of prio) {
        if (pool <= 0) break;
        if (owed[d.id] === undefined) continue;
        const room = round2(owed[d.id] - pay[d.id]);
        const p = Math.min(room, pool);
        if (p > 0) { pay[d.id] = round2(pay[d.id] + p); pool = round2(pool - p); }
      }
    }
    for (const d of debts) {
      if (owed[d.id] === undefined) continue;
      const nb = round2(owed[d.id] - pay[d.id]);
      paidM = round2(paidM + pay[d.id]);
      bal[d.id] = nb;
      if (nb <= EPS) { bal[d.id] = 0; payoffMonth[d.id] = month; open--; }
    }
    totalInterest = round2(totalInterest + interestM); totalPaid = round2(totalPaid + paidM);
    const total = round2(Object.values(bal).reduce((s, v) => s + v, 0));
    rows.push({ month, payment: paidM, interest: interestM, principal: round2(paidM - interestM), balance: total, balances: { ...bal } });
  }
  const order = input.map(d => ({ id: d.id, name: d.name, month: payoffMonth[d.id] }))
    .sort((a, b) => (a.month ?? Infinity) - (b.month ?? Infinity));
  const remaining = round2(Object.values(bal).reduce((s, v) => s + v, 0));
  return { method, months: rows.length, capped: open > 0, totalInterest, totalPaid, payoffMonth, order, rows, remaining };
}

/** Debts whose minimum does not even cover one month of interest (so the balance grows). */
export function underwaterDebts(debts: DebtInput[]): { id: string; name: string; interest: number; minNeeded: number }[] {
  return debts.filter(d => d.balance > EPS && d.aprPct > 0 && d.minPayment <= round2(d.balance * monthlyRate(d.aprPct)))
    .map(d => { const interest = round2(d.balance * monthlyRate(d.aprPct)); return { id: d.id, name: d.name, interest, minNeeded: round2(interest + 0.01) }; });
}

export interface Comparison {
  avalanche: PlanResult; snowball: PlanResult; minimums: PlanResult;
  interestSaved: Record<Method, number>;     // vs minimums only (0 for minimums)
  recommended: 'avalanche' | 'snowball';
  snowballExtraCost: number;                 // how much more interest snowball costs than avalanche (>= 0)
  monthsDiff: number;                        // snowball months - avalanche months
  verdict: string;
}

/** Plain words: avalanche unless snowball costs about the same (under $150 more, or finishes in the same month). */
export function compare(debts: DebtInput[], extra: number, once?: OneTime): Comparison {
  const avalanche = simulate(debts, extra, 'avalanche', MAX_MONTHS, once), snowball = simulate(debts, extra, 'snowball', MAX_MONTHS, once), minimums = simulate(debts, 0, 'minimums');
  const saved = (p: PlanResult) => Math.max(0, round2(minimums.totalInterest - p.totalInterest));
  const snowballExtraCost = Math.max(0, round2(snowball.totalInterest - avalanche.totalInterest));
  const monthsDiff = snowball.months - avalanche.months;
  const sameWay = debts.filter(d => d.balance > EPS).length < 2 || (snowballExtraCost === 0 && monthsDiff === 0);
  let verdict: string;
  if (sameWay) verdict = 'For your debts both ways cost the same, so pick the one you like.';
  else if (snowballExtraCost < 150 || monthsDiff < 1) verdict = `Snowball costs just ${fmt(snowballExtraCost)} more and gives faster wins. Pay the highest rate first to pay the least, or the smallest balance first for quick wins. Either one works.`;
  else verdict = `Paying the highest rate first saves you the most. Smallest balance first costs ${fmt(snowballExtraCost)} more${monthsDiff > 0 ? ` and takes ${monthsDiff} ${monthsDiff === 1 ? 'month' : 'months'} longer` : ''}.`;
  return { avalanche, snowball, minimums, interestSaved: { avalanche: saved(avalanche), snowball: saved(snowball), minimums: 0 }, recommended: 'avalanche', snowballExtraCost, monthsDiff, verdict };
}
const fmt = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

// ---------------------------------------------------------------- balance transfer what-if
export interface TransferInput { balance: number; currentAprPct: number; payment: number; feePct: number; introMonths: number; newAprPct: number }
export interface TransferResult {
  keep: { months: number | null; interest: number; total: number };
  move: { months: number | null; interest: number; fee: number; total: number };
  saves: number | null;                 // keep.total - move.total (null if keeping never pays off)
  worthIt: boolean;
  introPaidOff: boolean;                // paid off before the intro ends
}
function runSingle(balance: number, aprAt: (month: number) => number, payment: number, cap = MAX_MONTHS) {
  let b = round2(balance), interest = 0, m = 0;
  while (b > EPS && m < cap) {
    m++;
    const i = round2(b * monthlyRate(aprAt(m)));
    const pay = Math.min(payment, round2(b + i));
    b = round2(b + i - pay); interest = round2(interest + i);
  }
  return { months: b > EPS ? null : m, interest, left: b };
}
export function balanceTransfer(t: TransferInput): TransferResult {
  const keep = runSingle(t.balance, () => t.currentAprPct, t.payment);
  const fee = round2(t.balance * (t.feePct / 100));
  const mv = runSingle(round2(t.balance + fee), m => (m <= t.introMonths ? 0 : t.newAprPct), t.payment);
  const keepTotal = round2(t.balance + keep.interest), moveTotal = round2(t.balance + mv.interest + fee);
  const saves = keep.months === null ? null : round2(keepTotal - moveTotal);
  return {
    keep: { months: keep.months, interest: keep.interest, total: keepTotal },
    move: { months: mv.months, interest: mv.interest, fee, total: moveTotal },
    saves, worthIt: saves === null ? mv.months !== null : saves > 0, introPaidOff: mv.months !== null && mv.months <= t.introMonths,
  };
}
