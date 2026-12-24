// Every cost of buying a home, line by line. Pure math on the figures in src/data/homeCosts.ts; any line can be replaced by the person's own number.
import type { StateCost } from '../../data/homeCosts';
import { HOME_LIMIT } from '../../data/homeCosts';
import { monthlyPayment } from '../debt/amortization';

export type LoanKind = 'normal' | 'fha' | 'va' | 'usda' | 'cash';
export type HomeKind = 'house' | 'condo' | 'new';
export interface HomeInput {
  price: number; downPct: number; loan: LoanKind; apr: number; years: number; home: HomeKind; hoa: number;
  first: boolean; vaAgain: boolean; vaExempt: boolean; place: string;
  /** Lines the person replaced with their own number. */
  own: Record<string, number>;
  /** "Could also come up" lines the person switched on. */
  on: string[];
}
export type GroupKey = 'loan' | 'legal' | 'tax' | 'ahead' | 'after' | 'month' | 'maybe';
export interface Line { id: string; group: GroupKey; label: string; amount: number; why: string; edited?: boolean }
export interface HomeCost {
  lines: Line[]; down: number; base: number; financedFee: number; loan: number;
  closing: number; after: number; cash: number; monthly: number; payment: number; firstYear: number; cushion: number;
  /** Months until mortgage insurance ends. 0 = none, null = lasts as long as the loan. */
  miMonths: number | null; warn: string[];
}
export const MIN_DOWN: Record<LoanKind, number> = { normal: 3, fha: 3.5, va: 0, usda: 0, cash: 100 };
/** New York's "mansion tax": one rate on the whole price. */
const NY_MANSION: [from: number, pct: number][] = [[25e6, 3.9], [20e6, 3.75], [15e6, 3.5], [10e6, 3.25], [5e6, 2.25], [3e6, 1.5], [2e6, 1.25], [1e6, 1]];

export function buyerTransferTax(s: StateCost, i: Pick<HomeInput, 'price' | 'first' | 'place'>): number {
  const p = i.price, place = s.places?.find(x => x.id === i.place), pct = place?.buy ?? s.buy;
  if (s.code === 'VT') return Math.min(p, 200000) * 0.005 + Math.max(0, p - 200000) * 0.0147;
  if (s.code === 'DC') return p * (i.first && p <= 753000 ? 0.00725 : p < 400000 ? 0.011 : 0.0145);
  if (s.code === 'NY') return p * (NY_MANSION.find(([from]) => p >= from)?.[1] ?? 0) / 100;
  if (s.code === 'DE' && i.first) return Math.max(0, p * pct / 100 - Math.min(p, 400000) * 0.005);
  if (s.code === 'MD' && i.first) return p * (pct - 0.25) / 100;
  return p * pct / 100;
}
export function mortgageTax(s: StateCost, loan: number, place: string): number {
  const pct = s.places?.find(x => x.id === place)?.loan ?? s.loan;
  if (s.code === 'NY' && place === 'nyc' && loan >= 500000) return loan * 0.01925;
  if (s.code === 'GA') return Math.min(25000, loan * pct / 100);
  if (s.code === 'TN') return Math.max(0, loan - 2000) * pct / 100;
  return loan * pct / 100;
}
/** Insurance follows what it costs to rebuild, roughly 80% of the price, not the land. */
export const insuranceYear = (s: StateCost, price: number, home: HomeKind) => s.ins * (0.3 + 0.7 * Math.min(price * 0.8, 1500000) / 300000) * (home === 'condo' ? 0.35 : 1);

export function homeCost(s: StateCost, i: HomeInput): HomeCost {
  const cash = i.loan === 'cash', down = cash ? i.price : i.price * Math.min(100, Math.max(0, i.downPct)) / 100, downPct = i.price ? down / i.price * 100 : 0, base = Math.max(0, i.price - down);
  const feePct = i.loan === 'fha' ? 1.75 : i.loan === 'usda' ? 1 : i.loan === 'va' && !i.vaExempt ? (downPct >= 10 ? 1.25 : downPct >= 5 ? 1.5 : i.vaAgain ? 3.3 : 2.15) : 0;
  const financedFee = base * feePct / 100, loan = base + financedFee, n = Math.max(1, Math.round(i.years * 12)), payment = loan > 0 ? monthlyPayment(loan, i.apr, n) : 0;
  const place = s.places?.find(p => p.id === i.place), condo = i.home === 'condo', borrow = loan > 0;
  const taxYear = i.price * s.tax / 100, insYear = insuranceYear(s, i.price, i.home);
  const miPct = !borrow ? 0 : i.loan === 'normal' ? (downPct >= 20 ? 0 : downPct >= 10 ? 0.4 : 0.6) : i.loan === 'fha' ? (downPct >= 10 ? 0.5 : 0.55) : i.loan === 'usda' ? 0.35 : 0;

  const lines: Line[] = [];
  const add = (group: GroupKey, id: string, label: string, amount: number, why: string, show = true) => {
    if (!show) return;
    const mine = i.own[id];
    lines.push({ id, group, label, why, amount: Math.round(mine ?? amount), edited: mine !== undefined });
  };
  // What a line is after any edit, so later lines that depend on it stay in step.
  const val = (id: string, or: number) => i.own[id] ?? or;
  const taxMonth = val('m-tax', taxYear / 12), insMonth = val('m-ins', insYear / 12);

  add('loan', 'origination', 'Lender’s fee', base * 0.005, 'For making the loan. It varies a lot, so ask three lenders. Paying for a lower rate costs more.', borrow);
  add('loan', 'underwriting', 'Paperwork checks', 995, 'The lender checks your pay and savings.', borrow);
  add('loan', 'appraisal', 'Appraisal', 600, 'Someone checks the home is worth the price. You pay even if the deal falls through.', borrow);
  add('loan', 'reports', 'Credit score and flood reports', 125, 'Small lender costs.', borrow);
  add('legal', 'inspection', 'Home inspection', condo ? 350 : 450, 'Finds problems before it’s too late. Paid before closing, and you don’t get it back.');
  add('legal', 'title', 'Title search and insurance', Math.max(750, i.price * s.title / 100), 'Protects you and the lender if someone else claims the home. In some places the seller pays part.');
  add('legal', 'settlement', 'Closing company', s.settle, 'Handles the money and the signing.');
  add('legal', 'lawyer', 'Lawyer', s.law, s.lawyer ? 'A lawyer usually handles the closing here.' : '', s.lawyer);
  add('legal', 'condo-docs', 'HOA or condo papers', 400, 'Transfer fee, documents and sometimes a move-in fee.', condo || i.hoa > 0);
  add('tax', 'recording', 'Recording fee', s.record, 'The county writes down that you own it.');
  const tt = buyerTransferTax(s, i), mt = borrow ? mortgageTax(s, loan, i.place) : 0;
  add('tax', 'transfer', s.code === 'NY' ? 'Mansion tax' : 'Transfer tax, your share', tt, place?.buy !== undefined ? place.note : s.code === 'NY' ? 'New York buyers pay this from $1 million up.' : 'A tax on the sale. Who pays is agreed in the contract.', tt > 0);
  add('tax', 'mortgage-tax', 'Tax on the mortgage', mt, place?.loan !== undefined ? place.note : `${s.name} taxes new mortgages, and the buyer pays.`, mt > 0);
  add('ahead', 'pre-ins', 'First year of home insurance', insMonth * 12, 'Paid in full before you get the keys.');
  add('ahead', 'pre-escrow', 'Set aside for tax and insurance', taxMonth * 4 + insMonth * 2, 'The lender holds a few months so the next bills can be paid.', borrow);
  add('ahead', 'pre-tax', 'Property tax for your part of the year', taxMonth * 2, 'You take over the bill from the day you own it.', !borrow);
  add('ahead', 'pre-interest', 'Interest until the first payment', loan * i.apr / 100 / 365 * 15, 'About 15 days. Closing late in the month makes it smaller.', borrow);
  add('after', 'moving', 'Moving', 1800, 'A local move. Moving across the country is often $4,000 to $10,000.');
  add('after', 'setup', 'Locks, tools and turning on utilities', 600, 'New locks, a ladder, a mower, deposits.');
  add('after', 'furnish', 'Furniture, curtains, appliances', i.home === 'new' ? 5000 : 3000, i.home === 'new' ? 'New homes often come without blinds, a fridge, a washer or a finished yard.' : 'The seller may take the fridge and washer. Put it in the contract.');
  add('after', 'fixes', 'First fixes', i.home === 'new' ? 500 : i.price * 0.005, 'Paint, small repairs and whatever the inspection found.');

  add('maybe', 'x-agent', 'Your own agent’s fee', i.price * 0.025, 'Since 2024 you sign an agreement with your agent. If the seller won’t pay the fee, you do.');
  add('maybe', 'x-survey', 'Land survey', 500, 'Shows where your land ends. Some lenders and states want one.', !condo);
  add('maybe', 'x-sewer', 'Sewer camera, radon and termite checks', 450, 'Cheap next to a broken sewer pipe, which can cost $5,000 to $20,000.', !condo);
  add('maybe', 'x-well', 'Well and septic checks', 600, 'If the home isn’t on city water and sewer.', !condo);
  add('maybe', 'x-flood', 'First year of flood insurance', 1000, 'Lenders require it in high-risk flood areas. It can be much more by the water.');
  add('maybe', 'x-lock', 'Keeping your rate if closing is late', loan * 0.0025, 'Lenders charge to hold your rate for longer.', borrow);
  add('maybe', 'x-gap', 'Appraisal comes in low', i.price * 0.03, 'If the home is valued below your offer, you may have to cover the gap in cash.', borrow);
  add('maybe', 'x-supp', 'Extra tax bill in year one', i.price * 0.003, 'The county catches up to your price. This bill often comes straight to you.', !!s.resets);
  add('maybe', 'x-special', 'One-time HOA charge', 3000, 'For a big shared repair, like a roof. Ask to see the HOA’s savings.', condo || i.hoa > 0);
  add('maybe', 'x-system', 'A big breakdown', 9000, 'A new roof, furnace or air conditioner in the first years.', !condo && i.home !== 'new');

  add('month', 'm-loan', 'Loan payment', payment, 'Pays back the loan and its interest. It stays the same on a fixed rate.', borrow);
  add('month', 'm-tax', 'Property tax', taxYear / 12, `About ${s.tax}% of the price a year in ${s.name}. Towns differ a lot.`);
  add('month', 'm-ins', 'Home insurance', insYear / 12, condo ? 'Covers the inside of your unit. The building’s policy is in the HOA fee.' : 'An estimate from state averages. Get a real quote early.');
  add('month', 'm-mi', 'Mortgage insurance', base * miPct / 1200, i.loan === 'fha' ? (downPct >= 10 ? 'Lasts 11 years.' : 'Lasts as long as the loan, unless you refinance.') : i.loan === 'usda' ? 'Lasts as long as the loan.' : 'Because you put down less than 20%. It goes away later.', miPct > 0);
  add('month', 'm-hoa', 'HOA fee', i.hoa, 'It usually goes up every year.', i.hoa > 0);
  add('month', 'm-upkeep', 'Repairs and upkeep', i.price * (condo ? 0.005 : i.home === 'new' ? 0.005 : 0.01) / 12, condo ? 'About half a percent of the price a year.' : 'Set aside about 1% of the price a year. Less for a new home, more for an old one.');
  add('month', 'm-utils', 'Power, heat, water, trash, internet', condo ? 260 : 420, 'A national guess. Ask the seller for a year of bills.');

  const sum = (g: GroupKey[]) => lines.filter(l => g.includes(l.group)).reduce((t, l) => t + l.amount, 0);
  const extra = lines.filter(l => l.group === 'maybe' && i.on.includes(l.id)).reduce((t, l) => t + l.amount, 0);
  const closing = sum(['loan', 'legal', 'tax', 'ahead']), after = sum(['after']), monthly = sum(['month']);
  const warn: string[] = [];
  if (!cash && downPct < MIN_DOWN[i.loan]) warn.push(`This kind of loan needs at least ${MIN_DOWN[i.loan]}% down.`);
  if (i.loan === 'normal' && base > HOME_LIMIT) warn.push(`Loans over $${HOME_LIMIT.toLocaleString('en-US')} are “jumbo” in most places (the 2027 limit). They often need more down and more savings.`);
  if (i.loan === 'fha' && base > HOME_LIMIT * 0.65) warn.push('FHA loans have a limit for each county, lower than for normal loans. Check yours at hud.gov.');
  if (i.loan === 'usda') warn.push('USDA loans are only for some rural and outer-suburb areas, and your pay must be under a limit.');
  let miMonths: number | null = 0;
  if (miPct > 0) {
    if (i.loan === 'fha') miMonths = downPct >= 10 ? 132 : null;
    else if (i.loan === 'usda') miMonths = null;
    else { let b = loan, m = 0; const r = i.apr / 1200; while (b > i.price * 0.8 && m < n) { b = b * (1 + r) - payment; m++; } miMonths = m; }
  }
  const total = down + closing + after + extra;
  return { lines, down, base, financedFee, loan, closing, after: after + extra, cash: total, monthly, payment, firstYear: total + monthly * 12, cushion: monthly * 3, miMonths, warn };
}
