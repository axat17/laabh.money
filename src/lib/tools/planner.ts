// Pure logic for the spend planner, add-next ranking, compare and trip tools.
import type { Card, CategoryId } from '../schema';
import { rateFor, type RateInfo, type ValuationCtx } from '../earn';
import { annualValue } from '../periods';
import type { YMD } from '../dates';

export type SpendProfile = Record<string, number>; // categoryId -> monthly USD

export const PRESETS: { id: string; label: string; emoji: string; spend: SpendProfile }[] = [
  { id: 'family', label: 'Typical family', emoji: '👨‍👩‍👧', spend: { groceries: 900, dining: 300, gas: 250, utilities: 300, drugstore: 80, 'online-shopping': 250, streaming: 40, entertainment: 100, 'wholesale-clubs': 200, other: 500 } },
  { id: 'student', label: 'Student', emoji: '🎒', spend: { groceries: 200, dining: 150, gas: 40, transit: 40, streaming: 25, 'online-shopping': 100, entertainment: 50, other: 150 } },
  { id: 'traveler', label: 'Travels a lot', emoji: '✈️', spend: { groceries: 400, dining: 600, flights: 400, hotels: 350, transit: 100, gas: 80, streaming: 30, 'online-shopping': 200, other: 400 } },
  { id: 'remote', label: 'Works from home', emoji: '🏠', spend: { groceries: 450, dining: 300, utilities: 250, streaming: 50, 'online-shopping': 300, drugstore: 50, gas: 40, entertainment: 80, other: 300 } },
];

const CAP_MONTHS = { monthly: 1, quarterly: 3, annual: 12 } as const;

/** Annual reward value in USD for a given annual spend in one category at the given rate. */
export function annualRewardUsd(r: RateInfo, annualSpend: number): number {
  if (annualSpend <= 0) return 0;
  let eligible = annualSpend;
  let rest = 0;
  if (r.source === 'rotating') { // active only one quarter a year
    eligible = annualSpend / 4; rest = annualSpend - eligible;
  }
  let hi = eligible, lo = 0;
  if (r.cap) {
    const capYear = r.cap.amountUsd * (12 / CAP_MONTHS[r.cap.period]);
    const capEff = r.source === 'rotating' ? r.cap.amountUsd : capYear;
    hi = Math.min(eligible, capEff); lo = eligible - hi;
  }
  const baseMult = r.card.baseEarn;
  const afterMult = r.afterCapMultiplier ?? baseMult;
  const cents = hi * r.multiplier * r.cpp + lo * afterMult * r.cpp + rest * baseMult * r.cpp;
  return cents / 100;
}

export interface CatResult { category: CategoryId; monthly: number; card: Card; rate: RateInfo; annual: number; runnerUp?: { card: Card; annual: number } }
export interface PlanResult {
  rows: CatResult[]; gross: number; fees: number; credits: number; net: number; totalSpend: number;
}

export const usableCredits = (card: Card, pct: number) => card.benefits.reduce((s, b) => s + annualValue(b), 0) * (pct / 100);

/** Best owned card per category with annual rewards; credits/fees counted once per card in the wallet. */
export function planSpend(cards: Card[], spend: SpendProfile, today: YMD, ctx: ValuationCtx, creditPct: number): PlanResult {
  const rows: CatResult[] = [];
  for (const [category, monthly] of Object.entries(spend)) {
    if (!(monthly > 0) || !cards.length) continue;
    const scored = cards.map(c => { const rate = rateFor(c, category as CategoryId, today, ctx); return { c, rate, annual: annualRewardUsd(rate, monthly * 12) }; })
      .sort((a, b) => b.annual - a.annual || a.c.annualFeeUsd - b.c.annualFeeUsd || a.c.name.localeCompare(b.c.name));
    const top = scored[0], second = scored[1];
    rows.push({ category: category as CategoryId, monthly, card: top.c, rate: top.rate, annual: top.annual, runnerUp: second ? { card: second.c, annual: second.annual } : undefined });
  }
  const gross = rows.reduce((s, r) => s + r.annual, 0);
  const fees = cards.reduce((s, c) => s + c.annualFeeUsd, 0);
  const credits = cards.reduce((s, c) => s + usableCredits(c, creditPct), 0);
  return { rows, gross, fees, credits, net: gross + credits - fees, totalSpend: rows.reduce((s, r) => s + r.monthly * 12, 0) };
}

export interface AddNextResult {
  card: Card; gain: number; credits: number; fee: number; marginal: number;
  bonusValue: number; yearOne: number; categoriesWon: CategoryId[]; reason: string;
}
export function bonusValueUsd(card: Card, ctx: ValuationCtx, cppFor: (c: Card) => number): number {
  const b = card.signupBonus; if (!b) return 0;
  if (b.estValueUsd != null) return b.estValueUsd;
  return b.unit === 'usd' ? b.amount : (b.amount * cppFor(card)) / 100;
}

export function rankAddNext(catalog: Card[], owned: Card[], spend: SpendProfile, today: YMD, ctx: ValuationCtx, creditPct: number, cppFor: (c: Card) => number): AddNextResult[] {
  const ownedIds = new Set(owned.map(c => c.id));
  const base = planSpend(owned, spend, today, ctx, creditPct);
  const baseByCat = new Map(base.rows.map(r => [r.category, r.annual]));
  const out: AddNextResult[] = [];
  for (const card of catalog) {
    if (ownedIds.has(card.id) || card.status !== 'open') continue;
    const withIt = planSpend([...owned, card], spend, today, ctx, creditPct);
    const won = withIt.rows.filter(r => r.card.id === card.id && r.annual > (baseByCat.get(r.category) ?? 0) + 0.005);
    const gain = withIt.gross - base.gross;
    const credits = usableCredits(card, creditPct);
    const marginal = gain + credits - card.annualFeeUsd;
    const bonusValue = bonusValueUsd(card, ctx, cppFor);
    const yearOne = marginal + bonusValue + (card.firstYearAnnualFeeWaived ? card.annualFeeUsd : 0);
    const names = won.map(r => r.category);
    const reason = `About $${Math.round(gain)} more back a year on your shopping` +
      (credits >= 1 ? `, plus about $${Math.round(credits)} of free money you'd likely use` : '') +
      (card.annualFeeUsd ? `, minus the $${card.annualFeeUsd} yearly fee` : '') + `. That's about $${Math.round(marginal)} a year.`;
    out.push({ card, gain, credits, fee: card.annualFeeUsd, marginal, bonusValue, yearOne, categoriesWon: names, reason });
  }
  return out;
}

// ---- trip / purchase modes ----
export interface TripMode { id: string; label: string; emoji: string; categories: CategoryId[]; foreign?: boolean; big?: boolean; blurb: string; amount: number }
export const TRIP_MODES: TripMode[] = [
  { id: 'flights', label: 'Plane tickets', emoji: '✈️', categories: ['flights'], blurb: 'Buying plane tickets.', amount: 800 },
  { id: 'hotels', label: 'Hotel stay', emoji: '🏨', categories: ['hotels'], blurb: 'Paying for a hotel.', amount: 600 },
  { id: 'foreign', label: 'Trip to another country', emoji: '🌍', categories: ['travel', 'dining', 'other'], foreign: true, blurb: 'Paying for things while you are in another country. Only cards with no extra fee abroad are shown.', amount: 1500 },
  { id: 'dining', label: 'Eating out', emoji: '🍽️', categories: ['dining'], blurb: 'Restaurants, takeout and food delivery.', amount: 300 },
  { id: 'big', label: 'Big purchase (over $1,000)', emoji: '🛍️', categories: ['online-shopping', 'other'], big: true, blurb: 'Like a TV, a laptop or furniture. Some cards also protect what you buy.', amount: 1500 },
  { id: 'groceries', label: 'Big grocery shop', emoji: '🛒', categories: ['groceries'], blurb: 'Supermarkets. Big stores like Walmart, Target and Costco often don’t count as groceries.', amount: 400 },
];

export interface TripPick { card: Card; rate: RateInfo; centsPerDollar: number; caveats: string[]; protections: string[] }
const PROTECTION_RE = /warrant|purchase protection|price protection|return protection|trip (delay|cancel)|rental|insurance|protect/i;

/** Rank cards for a trip or purchase. Caveats are already in plain words. */
export function rankForTrip(cards: Card[], mode: TripMode, today: YMD, ctx: ValuationCtx): TripPick[] {
  const pool = mode.foreign ? cards.filter(c => c.foreignTxFeePct === 0) : cards;
  const cat = mode.categories[0];
  return pool.map(card => {
    const rate = rateFor(card, cat, today, ctx);
    const caveats: string[] = [];
    if (rate.cap) caveats.push(`The extra money back stops after the first $${rate.cap.amountUsd.toLocaleString('en-US')} you spend ${rate.cap.period === 'monthly' ? 'each month' : rate.cap.period === 'annual' ? 'each year' : 'every 3 months'}.`);
    if (rate.portal) caveats.push(`Or about $${(Math.round(rate.portal.centsPerDollar * 100) / 100).toLocaleString('en-US')} back for every $100 if you book through ${rate.portal.where}.`);
    if (rate.source === 'rotating') caveats.push('This bonus changes every 3 months. Turn it on first in your bank’s app.');
    if (mode.foreign && card.foreignTxFeePct === 0) caveats.push('No extra fee when you pay in another country.');
    if (!mode.foreign && card.foreignTxFeePct > 0 && (mode.id === 'flights' || mode.id === 'hotels')) caveats.push(`Adds a ${card.foreignTxFeePct}% fee if you pay in another country.`);
    const protections = mode.big ? [...new Set([...card.benefits.filter(b => PROTECTION_RE.test(b.name + ' ' + b.description)).map(b => b.name), ...card.tags.filter(t => PROTECTION_RE.test(t))])] : [];
    return { card, rate, centsPerDollar: rate.centsPerDollar, caveats, protections };
  }).sort((a, b) => b.centsPerDollar - a.centsPerDollar || (a.rate.cap ? 1 : 0) - (b.rate.cap ? 1 : 0) || a.card.annualFeeUsd - b.card.annualFeeUsd);
}

// ---- portfolio ----
export interface PortfolioRow { currencyId: string; name: string; balance: number; low: number; mid: number; high: number; cppLow: number; cppDefault: number; cppHigh: number }
export function portfolioRows(currencies: { id: string; name: string; cppLow: number; cppHigh: number; cppDefault: number }[], balances: Record<string, number>, overrides: Record<string, number> = {}): PortfolioRow[] {
  return currencies.filter(c => (balances[c.id] ?? 0) > 0).map(c => {
    const b = balances[c.id]; const o = overrides[c.id];
    const [l, m, h] = o ? [o, o, o] : [c.cppLow, c.cppDefault, c.cppHigh];
    return { currencyId: c.id, name: c.name, balance: b, low: (b * l) / 100, mid: (b * m) / 100, high: (b * h) / 100, cppLow: l, cppDefault: m, cppHigh: h };
  });
}

// ---- bonus tracker ----
export interface BonusStatus { deadline: YMD; daysLeft: number; remaining: number; perDay: number; perWeek: number; pct: number; done: boolean; expired: boolean }
export function bonusStatus(startDate: YMD, months: number, spendUsd: number, spent: number, today: YMD, addMonths: (s: YMD, n: number) => YMD, diffDays: (a: YMD, b: YMD) => number): BonusStatus {
  const deadline = addMonths(startDate, months);
  const daysLeft = diffDays(today, deadline);
  const remaining = Math.max(0, spendUsd - spent);
  const perDay = daysLeft > 0 ? remaining / daysLeft : remaining;
  return { deadline, daysLeft, remaining, perDay, perWeek: perDay * 7, pct: spendUsd > 0 ? Math.min(100, (spent / spendUsd) * 100) : 100, done: remaining === 0, expired: daysLeft < 0 && remaining > 0 };
}
