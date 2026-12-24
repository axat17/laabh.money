// Plain-language helpers: turn card data into words a 10-year-old understands (see docs/UX-SPEC.md).
import type { Benefit, Card, CategoryId, Merchant } from './schema';
import { daysInMonth, diffDays, fmt, parseYMD, prettyDate, type YMD } from './dates';
import { compareRates, rateFor, type RateInfo, type ValuationCtx } from './earn';
import type { BenefitInstance } from './benefits';
import { annualValue, type PeriodName } from './periods';
import { usd } from './format';

// ---------- money ----------
/** Dollars back for every $100 spent, from a rate (cents per $1 == dollars per $100). */
export const per100 = (r: Pick<RateInfo, 'centsPerDollar'>) => Math.round(r.centsPerDollar * 100) / 100;
/** "$6", "$1.50", "$4.20" */
export function money100(n: number): string {
  const v = Math.round(n * 100) / 100;
  return Number.isInteger(v) ? usd(v) : usd(v, 2);
}
/** Dollars back per $100 for one card in one category (handles caps, rotating bonuses, point value). */
export function dollarsPer100(card: Card, category: CategoryId, today: YMD, ctx: ValuationCtx): number {
  return per100(rateFor(card, category, today, ctx));
}

// ---------- words ----------
const REPLACE: [RegExp, string][] = [
  [/Rotating quarterly category; activate each quarter/gi, 'Bonus that changes every 3 months; turn it on each time'],
  [/\bsemi-?annual(ly)?\b/gi, 'twice-a-year'],
  [/\bquarterly\b/gi, 'every-3-months'],
  [/\beach quarter\b/gi, 'every 3 months'],
  [/\bper quarter\b/gi, 'every 3 months'],
  [/\banniversary\b/gi, 'card-year'],
  [/\bmerchants?\b/gi, 'store'],
  [/\bmultipliers?\b/gi, 'bonus'],
  [/\bvaluations?\b/gi, 'value'],
  [/\bcurrenc(y|ies)\b/gi, 'points'],
  [/\bperiods?\b/gi, 'time'],
  [/\bannual fee\b/gi, 'yearly fee'],
  [/\bsign-?up bonus\b/gi, 'welcome bonus'],
];
/** Swap jargon in data-sourced text for plain words. Keeps the first letter's case. */
export function plainify(s: string): string {
  let out = s;
  for (const [re, rep] of REPLACE) out = out.replace(re, m => (m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase() ? rep[0].toUpperCase() + rep.slice(1) : rep));
  return out;
}

/** How often free money comes back, in plain words. */
export function howOften(period: PeriodName, basis: Benefit['resetBasis'] = 'calendar'): string {
  const base: Record<PeriodName, string> = {
    monthly: 'every month', quarterly: 'every 3 months', semiannual: 'twice a year', annual: 'once a year', multiyear: 'every 4 years', onetime: 'one time only',
  };
  return basis === 'anniversary' && period !== 'onetime' ? `${base[period]} (counted from the month you got the card)` : base[period];
}

/** "Uber Cash" -> "Uber money", "Dining credit" -> "Dining money". */
export function moneyName(b: Pick<Benefit, 'name'>): string {
  const n = plainify(b.name).replace(/\s+(statement\s+)?credit$/i, '').replace(/\s+cash$/i, '');
  return /money$/i.test(n) ? n : `${n} money`;
}
/** "$10 Uber money" */
export const moneyTitle = (b: Pick<Benefit, 'name' | 'valueUsd'>) => `${usd(b.valueUsd, Number.isInteger(b.valueUsd) ? 0 : 2)} ${moneyName(b)}`;

const EMOJI: [RegExp, string][] = [
  [/uber|lyft|rideshare/i, '🚕'], [/dunkin/i, '🍩'], [/airline|flight|southwest|delta/i, '✈️'], [/dining|resy|restaurant|tables/i, '🍽️'], [/hotel|stays|resort|hilton|\bthe edit\b/i, '🏨'], [/stream|entertainment|apple tv|music|disney|hulu/i, '📺'], [/clear|global entry|precheck|tsa/i, '🛂'],
  [/walmart/i, '🛒'], [/lululemon|saks/i, '👕'], [/equinox|peloton|oura/i, '💪'], [/stubhub|ticket/i, '🎟️'], [/travel/i, '🧳'], [/miles|points/i, '⭐'],
];
export function benefitEmoji(name: string): string {
  for (const [re, e] of EMOJI) if (re.test(name)) return e;
  return '🎁';
}

const ISSUER_SHORT: Record<string, string> = { 'American Express': 'Amex', 'Bank of America': 'Bank of America', 'Capital One': 'Capital One', 'Wells Fargo': 'Wells Fargo', 'U.S. Bank': 'U.S. Bank' };
export const issuerShort = (issuer: string) => ISSUER_SHORT[issuer] ?? issuer;

/** Friendly short card name: "American Express Gold Card" -> "Amex Gold". */
export function shortName(card: Pick<Card, 'name' | 'issuer'>): string {
  let n = card.name.replace(/^The /, '').replace(/ from American Express$/, '').replace(/ American Express Card$/, '')
    .replace(/ American Express /, ' ').replace(/ (Credit )?Card$/, '').replace(/^American Express /, 'Amex ').trim();
  if (card.issuer === 'American Express' && !/^(Amex|Delta|Hilton|Marriott|Blue Cash)/.test(n)) n = `Amex ${n}`;
  if (!n.includes(' ')) n = card.name.replace(/^The /, ''); // "Apple Card", not "Apple"
  return n;
}

// ---------- which card ----------
export interface CategoryTile { id: CategoryId; emoji: string; label: string; words: string }
/** The 12 big tiles on "Which card?" (order matters). */
export const CATEGORY_TILES: CategoryTile[] = [
  { id: 'groceries', emoji: '🛒', label: 'Groceries', words: 'groceries' },
  { id: 'dining', emoji: '🍔', label: 'Restaurants & food delivery', words: 'restaurants and food delivery' },
  { id: 'gas', emoji: '⛽', label: 'Gas', words: 'gas' },
  { id: 'flights', emoji: '✈️', label: 'Flights', words: 'flights' },
  { id: 'hotels', emoji: '🏨', label: 'Hotels', words: 'hotels' },
  { id: 'transit', emoji: '🚕', label: 'Uber, taxi & trains', words: 'Uber, taxis and trains' },
  { id: 'online-shopping', emoji: '📦', label: 'Online shopping', words: 'online shopping' },
  { id: 'drugstore', emoji: '💊', label: 'Pharmacy', words: 'pharmacy' },
  { id: 'streaming', emoji: '📺', label: 'Streaming', words: 'streaming' },
  { id: 'utilities', emoji: '🧾', label: 'Bills & phone', words: 'bills and phone' },
  { id: 'wholesale-clubs', emoji: '🏬', label: "Costco & Sam's", words: "Costco and Sam's Club" },
  { id: 'other', emoji: '🧺', label: 'Everything else', words: 'everything else' },
];
const EXTRA_WORDS: Partial<Record<CategoryId, { emoji: string; label: string; words: string }>> = {
  travel: { emoji: '🧳', label: 'Travel', words: 'travel' },
  entertainment: { emoji: '🎟️', label: 'Movies & concerts', words: 'movies, concerts and shows' },
};
export function tileFor(id: CategoryId | string): CategoryTile | undefined {
  const t = CATEGORY_TILES.find(x => x.id === id);
  if (t) return t;
  const e = EXTRA_WORDS[id as CategoryId];
  return e ? { id: id as CategoryId, ...e } : undefined;
}

/** True when the card's "% back" really is cents per dollar (not points counted at a higher value). */
const isPlainCash = (r: RateInfo) => r.card.rewardType === 'cashback' && r.cpp === 1;

/** One plain sentence on why this card wins. */
export function plainReason(r: RateInfo, words: string): string {
  if (r.source === 'base') return `It pays the same on everything, and that is the most of your cards for ${words}.`;
  const m = r.multiplier;
  const cash = isPlainCash(r);
  const what = cash ? `${m}% back` : `${m} ${r.card.rewardType === 'miles' ? 'miles' : 'points'} for every $1`;
  return `It gives ${what} on ${words}${cash ? '' : ' — the most of your cards'}.`;
}

/** "Or $6.25 back per $100 if you book through Chase Travel." / "Or $7 back per $100 at Hilton hotels." —
 *  rates that need the bank's travel website or one brand, never the headline. */
export function portalLine(r: Pick<RateInfo, 'portal' | 'brand'>): string | null {
  const back = (cents: number) => `Or ${money100(Math.round(cents * 100) / 100)} back per $100`;
  return [
    r.brand ? `${back(r.brand.centsPerDollar)} ${r.brand.where}.` : null,
    r.portal ? `${back(r.portal.centsPerDollar)} if you book through ${r.portal.where}.` : null,
  ].filter(Boolean).join(' ') || null;
}

/** Plain "Why?" text: the math in kid words. */
export function whyText(r: RateInfo): string {
  const pts = r.card.rewardType === 'miles' ? 'miles' : 'points';
  if (isPlainCash(r)) {
    return `This card pays ${r.multiplier}% back. So $100 spent gives you ${money100(per100(r))} back.`;
  }
  return `This card gives ${r.multiplier} ${pts} for every $1. We count each of its ${pts} as worth about ${r.cpp}¢. ${r.multiplier} × ${r.cpp}¢ = ${(Math.round(r.centsPerDollar * 100) / 100)}¢ for every $1, which is about ${money100(per100(r))} for every $100.`;
}

const CAP_WORD = { monthly: 'a month', quarterly: 'every 3 months', annual: 'a year' } as const;
/** Small print in plain words (caps, booking rules, bonus that must be turned on, store notes). */
export function plainCaveats(r: RateInfo, opts: { categoryHint?: string; store?: Merchant; today?: YMD } = {}): string[] {
  const out: string[] = [];
  const earnNote = r.note;
  if (r.source !== 'base' && earnNote) {
    out.push(/^(booked|book|prepaid|purchased)/i.test(earnNote) ? `Only when ${earnNote[0].toLowerCase() + earnNote.slice(1)}.` : `Counts at: ${plainify(earnNote)}.`);
  }
  if (r.source === 'rotating') out.push(`This bonus changes every 3 months. Turn it on first in your ${issuerShort(r.card.issuer)} app or website.`);
  if (r.cap) out.push(`Only for the first ${usd(r.cap.amountUsd)} you spend ${CAP_WORD[r.cap.period]}. After that, about ${money100((r.afterCapCents ?? 0))} for every $100.`);
  if (r.source === 'parent') out.push('Counts as a general travel purchase.');
  if (r.rotatingNext) {
    const n = r.rotatingNext;
    const start = `${n.year}-${String((n.quarter - 1) * 3 + 1).padStart(2, '0')}-01`;
    out.push(`Good to know: starting ${prettyDate(start, false)}, this card gives about ${money100(n.multiplier * r.cpp)} for every $100 here (turn it on first).`);
  }
  if (opts.store) {
    const ov = opts.store.overrides.find(o => o.cardId === r.card.id);
    if (ov?.note) out.push(plainify(ov.note) + '.');
    out.push(...storeWarnings(opts.store, r.card));
  } else {
    if (opts.categoryHint) out.push(`This means: ${plainify(opts.categoryHint)}`);
    if (r.category === 'wholesale-clubs' && r.card.network !== 'visa') out.push('Costco stores only take Visa cards, so this card won’t work inside Costco.');
  }
  return [...new Set(out.map(s => s.replace(/\.\.$/, '.')))];
}

/** Hard warnings for a store, like "Costco stores only take Visa". */
export function storeWarnings(store: Merchant, card: Pick<Card, 'network' | 'name'>): string[] {
  const out: string[] = [];
  if (/costco/i.test(store.name) && !/gas/i.test(store.name)) {
    out.push(card.network === 'visa' ? 'Costco stores only take Visa cards — this one is a Visa, so it works.' : `Costco stores only take Visa cards, so this card won't work inside the store (Costco.com is fine).`);
  }
  if (store.note) out.push(plainify(store.note));
  return out;
}

export interface StoreRate { rate: RateInfo; category: CategoryId }
/** Rank owned cards for a store, honoring per-card overrides and preferring cards that actually work there. */
export function rankForStore(cards: Card[], store: Merchant, today: YMD, ctx: ValuationCtx): RateInfo[] {
  const visaOnly = /costco/i.test(store.name) && !/gas/i.test(store.name);
  return cards.map(c => rateFor(c, store.overrides.find(o => o.cardId === c.id)?.category ?? store.category, today, ctx, store.name))
    .sort((a, b) => (visaOnly ? (a.card.network === 'visa' ? 0 : 1) - (b.card.network === 'visa' ? 0 : 1) : 0) || compareRates(a, b, 'value'));
}

// ---------- free money ----------
export interface DeadlineGroup { key: string; label: string; date: YMD | null; items: BenefitInstance[] }
const sameMonth = (a: YMD, b: YMD) => a.slice(0, 7) === b.slice(0, 7);

/** Last day of today's month ("2026-12-31"). */
export const endOfMonth = (today: YMD): YMD => { const [y, m] = parseYMD(today); return fmt(y, m, daysInMonth(y, m)); };

export interface EndsThisMonth { total: number; used: number; left: number; end: YMD; items: BenefitInstance[] }
/**
 * THE one definition of "free money that ends this month", shared by Home and the first group on Free money:
 * money (of any kind — every month, every 3 months, once a year, card-year) whose deadline falls in today's calendar
 * month and hasn't passed. In December that includes the yearly money that runs out Dec 31.
 * `left` is the unused part — the number both pages show, labelled "ends this month".
 */
export function endsThisMonth(items: BenefitInstance[], today: YMD): EndsThisMonth {
  const mine = items.filter(i => !i.expired && i.usedKey && i.benefit.valueUsd > 0 && i.endDate && i.endDate < '9999' && i.endDate >= today && sameMonth(i.endDate, today));
  const round = (n: number) => Math.round(n * 100) / 100;
  const total = round(mine.reduce((s, i) => s + i.benefit.valueUsd, 0));
  const used = round(mine.filter(i => i.used).reduce((s, i) => s + i.benefit.valueUsd, 0));
  return { total, used, left: round(total - used), end: endOfMonth(today), items: mine };
}
/** True for an item that belongs in "ends this month" (see endsThisMonth). */
const inThisMonth = (i: BenefitInstance, today: YMD) => !!(i.usedKey && i.endDate && i.endDate < '9999' && i.endDate >= today && sameMonth(i.endDate, today));

/** Group free money by when it runs out, soonest first. The first group is everything that ends this month
 *  ("Use before Dec 31 · ends this month" — same items as endsThisMonth); card-year items without a date go last. */
export function deadlineGroups(items: BenefitInstance[], today: YMD): DeadlineGroup[] {
  const map = new Map<string, DeadlineGroup>();
  const [ty] = parseYMD(today);
  for (const i of items) {
    if (i.expired) continue;
    let key: string, label: string, date: YMD | null = i.endDate;
    if (inThisMonth(i, today)) {
      date = endOfMonth(today); key = date; label = `Use before ${prettyDate(date, false)} · ends this month`;
    } else if (i.benefit.resetBasis === 'anniversary' && i.benefit.period !== 'onetime') {
      key = 'card-year'; label = 'Once per card year (from the month you got the card)'; date = null;
    } else if (!i.endDate || i.endDate >= '9999') {
      key = 'any'; label = 'Use any time'; date = null;
    } else {
      key = i.endDate;
      const [y, m, d] = parseYMD(i.endDate);
      const nice = prettyDate(i.endDate, y !== ty);
      if (m === 12 && d === 31 && y === ty) label = 'Use this year (before Dec 31)';
      else label = `Use before ${nice}`;
    }
    if (!map.has(key)) map.set(key, { key, label, date, items: [] });
    map.get(key)!.items.push(i);
  }
  const rank = (g: DeadlineGroup) => g.key === 'card-year' ? 'zz1' : g.key === 'any' ? 'zz2' : g.key;
  return [...map.values()].sort((a, b) => rank(a).localeCompare(rank(b)));
}

/** Free money still unused that runs out this month; if none, the soonest upcoming deadline. */
export function freeMoneyNow(items: BenefitInstance[], today: YMD): { amount: number; by: YMD | null; thisMonth: boolean } {
  const open = items.filter(i => !i.used && !i.expired && i.usedKey && i.endDate && i.endDate < '9999');
  const month = open.filter(i => sameMonth(i.endDate!, today));
  if (month.length) return { amount: month.reduce((s, i) => s + i.benefit.valueUsd, 0), by: month.map(i => i.endDate!).sort()[0], thisMonth: true };
  const soon = open.map(i => i.endDate!).sort()[0];
  if (!soon) return { amount: 0, by: null, thisMonth: false };
  return { amount: open.filter(i => i.endDate === soon).reduce((s, i) => s + i.benefit.valueUsd, 0), by: soon, thisMonth: false };
}

/** One gentle tip, stable for the day: "Your Amex Gold gives $10 Uber money every month. Used it yet?" */
export function tipOfDay(items: BenefitInstance[], today: YMD): string | null {
  const pool = items.filter(i => !i.used && !i.expired && i.usedKey && i.benefit.valueUsd > 0);
  if (!pool.length) return null;
  const pick = pool[Math.abs(diffDays('2000-01-01', today)) % pool.length];
  return `Your ${shortName(pick.card)} gives ${moneyTitle(pick.benefit)} ${howOften(pick.benefit.period).replace(/ \(.*\)$/, '')}. Used it yet?`;
}

// ---------- card verdict ----------
export interface Verdict { tone: 'yes' | 'maybe' | 'think'; headline: string; detail: string }
/** "Is this card worth it?" in plain words, from yearly fee vs. free money (face value). */
export function verdict(card: Pick<Card, 'annualFeeUsd' | 'benefits'>): Verdict {
  const fee = card.annualFeeUsd;
  const free = Math.round(card.benefits.reduce((s, b) => s + annualValue(b), 0));
  if (fee === 0) return { tone: 'yes', headline: 'Yes — it costs nothing to keep.', detail: 'There is no yearly fee, so everything you get back is extra.' };
  if (free >= fee) return {
    tone: 'maybe', headline: 'Only if you use the free money.',
    detail: `It costs ${usd(fee)} a year. If you use all the free money (${usd(free)} a year), you get about ${usd(free - fee)} more than you pay.`,
  };
  return {
    tone: 'think', headline: 'Only if you spend a lot on it.',
    detail: free > 0
      ? `It costs ${usd(fee)} a year. The free money (${usd(free)} a year) covers part of that. The rest has to come from what you earn when you shop.`
      : `It costs ${usd(fee)} a year. You need to earn more than that back when you shop for it to be worth it.`,
  };
}

// ---------- this month (home dashboard) ----------
export interface MonthMoney { available: number; used: number; left: number; items: BenefitInstance[] }
/**
 * Free money that comes back EVERY MONTH: what this month gives you, how much you've ticked off, and what's left.
 * Money that resets once a year / every 3 months is NOT counted, even when its deadline happens to fall this month —
 * otherwise in December "this month" would show the whole yearly remainder.
 */
export function thisMonthMoney(items: BenefitInstance[], today: YMD): MonthMoney {
  const mine = items.filter(i => i.benefit.period === 'monthly' && !i.expired && i.usedKey && i.window
    && i.benefit.valueUsd > 0 && i.window.start <= today && (i.endDate ?? '') >= today);
  const round = (n: number) => Math.round(n * 100) / 100;
  const available = round(mine.reduce((s, i) => s + i.benefit.valueUsd, 0));
  const used = round(mine.filter(i => i.used).reduce((s, i) => s + i.benefit.valueUsd, 0));
  return { available, used, left: round(available - used), items: mine };
}

export interface Deadline { date: YMD; days: number; amount: number; items: BenefitInstance[] }
/** Unused free money with a real end date, soonest first (one entry per item). */
export function upcomingDeadlines(items: BenefitInstance[], today: YMD, limit = 5): BenefitInstance[] {
  return items.filter(i => !i.used && !i.expired && i.usedKey && i.benefit.valueUsd > 0 && i.endDate && i.endDate < '9999' && i.endDate >= today)
    .sort((a, b) => a.endDate!.localeCompare(b.endDate!) || b.benefit.valueUsd - a.benefit.valueUsd)
    .slice(0, limit);
}
/** The next date some unused free money runs out, with everything that runs out that day. */
export function nextDeadline(items: BenefitInstance[], today: YMD): Deadline | null {
  const all = upcomingDeadlines(items, today, Infinity);
  if (!all.length) return null;
  const date = all[0].endDate!;
  const same = all.filter(i => i.endDate === date);
  return { date, days: diffDays(today, date), amount: same.reduce((s, i) => s + i.benefit.valueUsd, 0), items: same };
}
/** "ends today" / "ends tomorrow" / "ends in 24 days" */
export function endsIn(days: number): string {
  return days <= 0 ? 'ends today' : days === 1 ? 'ends tomorrow' : `ends in ${days} days`;
}
/** "Uber money ends in 24 days" (one item) or "$45 of free money ends in 24 days" (several). */
export function deadlineSentence(d: Deadline): string {
  const what = d.items.length === 1 ? moneyName(d.items[0].benefit) : `${usd(d.amount)} of free money`;
  return `${what[0].toUpperCase()}${what.slice(1)} ${endsIn(d.days)}`;
}
/** "Good morning" / "Good afternoon" / "Good evening" for an hour 0–23. */
export const greeting = (hour: number) => hour < 5 ? 'Good evening' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
