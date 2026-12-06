import type { Card, CategoryId, Currency, Earn, RotatingQuarter } from './schema';
import { nextQuarter, quarterOf, type YMD } from './dates';

export interface ValuationCtx {
  currencies: Currency[];
  valuation?: 'low' | 'default' | 'high';
  cppOverrides?: Record<string, number>;
  mode?: 'value' | 'multiplier';
  /** Points currencies of the points/miles cards the person owns. A "cash back" card that earns such points
   * (e.g. Freedom Unlimited earning Chase points) is only worth the points value when paired with one of them;
   * on its own it pays plain cash back. Leave undefined to always use the points value. */
  pairedCurrencies?: string[];
}
export interface RateInfo {
  card: Card; category: CategoryId;
  multiplier: number; cpp: number; centsPerDollar: number;
  source: 'earn' | 'rotating' | 'base' | 'parent';
  cap?: { amountUsd: number; period: 'monthly' | 'quarterly' | 'annual' };
  afterCapMultiplier?: number; afterCapCents?: number;
  notes: string[]; portalOnly: boolean;
  rotatingNext?: RotatingQuarter;
  reason: string;
}

const PARENT: Partial<Record<CategoryId, CategoryId>> = { flights: 'travel', hotels: 'travel', transit: 'travel' };
const PORTAL_RE = /portal|booked (via|through|with|directly)|book(ed)? (via|through)|amex travel|chase travel|capital one travel|only at|only when/i;

export function cppFor(card: Card, ctx: ValuationCtx): number {
  const o = ctx.cppOverrides?.[card.currencyId];
  if (o && o > 0) return o;
  const cur = ctx.currencies.find(c => c.id === card.currencyId);
  if (cur && card.rewardType === 'cashback' && ctx.pairedCurrencies && !ctx.pairedCurrencies.includes(card.currencyId)) return card.pointValueCents;
  if (cur) return ctx.valuation === 'low' ? cur.cppLow : ctx.valuation === 'high' ? cur.cppHigh : cur.cppDefault;
  return card.pointValueCents;
}

export function activeRotating(card: Card, today: YMD): RotatingQuarter | undefined {
  const q = quarterOf(today);
  return card.rotatingSchedule.find(r => r.year === q.year && r.quarter === q.quarter);
}
export function upcomingRotating(card: Card, today: YMD): RotatingQuarter | undefined {
  const n = nextQuarter(quarterOf(today));
  return card.rotatingSchedule.find(r => r.year === n.year && r.quarter === n.quarter);
}
const PERIOD_WORD = { monthly: 'month', quarterly: 'quarter', annual: 'year' } as const;
const money = (n: number) => `$${n.toLocaleString('en-US')}`;
const fmtX = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1).replace(/\.0$/, '')}x`;

/** Effective earn for one card in one category (headline first-dollar rate, with cap info). */
export function rateFor(card: Card, category: CategoryId, today: YMD, ctx: ValuationCtx): RateInfo {
  const cpp = cppFor(card, ctx);
  type Cand = { mult: number; earn?: Earn; rot?: RotatingQuarter; source: RateInfo['source']; viaParent?: boolean };
  const cands: Cand[] = [];
  // A rotating bonus tagged "other" means a few specific odd stores (e.g. donations) — never "everything else".
  const active = category === 'other' ? undefined : activeRotating(card, today);
  const consider = (cat: CategoryId, viaParent: boolean) => {
    for (const e of card.earn) {
      if (e.category !== cat) continue;
      if (e.rotating) { if (active && active.categories.includes(cat)) cands.push({ mult: active.multiplier, earn: e, rot: active, source: 'rotating', viaParent }); }
      else cands.push({ mult: e.multiplier, earn: e, source: viaParent ? 'parent' : 'earn', viaParent });
    }
    if (active && active.categories.includes(cat) && !card.earn.some(e => e.category === cat && e.rotating))
      cands.push({ mult: active.multiplier, rot: active, source: 'rotating', viaParent });
  };
  consider(category, false);
  const parent = PARENT[category];
  if (!cands.length && parent) consider(parent, true);
  const best = cands.sort((a, b) => b.mult - a.mult)[0];
  const notes: string[] = [];
  let r: Omit<RateInfo, 'reason'>;
  if (best && best.mult > card.baseEarn) {
    const cap = best.rot?.capUsd ? { amountUsd: best.rot.capUsd, period: 'quarterly' as const } : best.earn?.cap;
    const after = cap ? (best.earn?.multiplierAfterCap ?? card.baseEarn) : undefined;
    if (best.earn?.note) notes.push(best.earn.note);
    if (best.viaParent) notes.push('Earned as a general travel purchase.');
    if (best.rot) notes.push(`Rotating category this quarter (Q${best.rot.quarter} ${best.rot.year})${best.rot.activationRequired ? ': activation required' : ''}.`);
    r = {
      card, category, multiplier: best.mult, cpp, centsPerDollar: best.mult * cpp, source: best.source,
      cap, afterCapMultiplier: after, afterCapCents: after != null ? after * cpp : undefined,
      notes, portalOnly: !!best.earn?.note && PORTAL_RE.test(best.earn.note), rotatingNext: undefined,
    };
  } else {
    // base earn; a lower earn entry for this category (e.g. 1x) is still base
    r = { card, category, multiplier: card.baseEarn, cpp, centsPerDollar: card.baseEarn * cpp, source: 'base', notes, portalOnly: false };
  }
  const nextRot = upcomingRotating(card, today);
  if (nextRot && nextRot.categories.includes(category) && !(best?.rot)) {
    r.rotatingNext = nextRot;
    notes.push(`Next quarter (Q${nextRot.quarter}) this card has ${fmtX(nextRot.multiplier)} on this category${nextRot.activationRequired ? ' (activation required)' : ''}.`);
  }
  let reason = `${fmtX(r.multiplier)} ${card.currency}`;
  if (cpp !== 1) reason += ` at ${cpp}¢ each`;
  reason += ` ≈ ${r.centsPerDollar.toFixed(1).replace(/\.0$/, '')}¢ per $1`;
  if (r.cap) reason += `; first ${money(r.cap.amountUsd)} per ${PERIOD_WORD[r.cap.period]}, then ${fmtX(r.afterCapMultiplier ?? 0)}`;
  if (r.source === 'base') reason = `Base rate: ${reason}`;
  return { ...r, reason };
}

export const score = (r: RateInfo, mode: 'value' | 'multiplier' = 'value') => mode === 'multiplier' ? r.multiplier : r.centsPerDollar;
export function compareRates(a: RateInfo, b: RateInfo, mode: 'value' | 'multiplier' = 'value'): number {
  return score(b, mode) - score(a, mode)
    || (a.cap ? 1 : 0) - (b.cap ? 1 : 0)
    || (a.portalOnly ? 1 : 0) - (b.portalOnly ? 1 : 0)
    || a.card.annualFeeUsd - b.card.annualFeeUsd
    || a.card.name.localeCompare(b.card.name);
}

export function rankCards(cards: Card[], category: CategoryId, today: YMD, ctx: ValuationCtx): RateInfo[] {
  return cards.map(c => rateFor(c, category, today, ctx)).sort((a, b) => compareRates(a, b, ctx.mode));
}

/** Best open card the user does NOT own, only if it beats their best (informational teaser). */
export function bestUnowned(catalog: Card[], ownedIds: string[], category: CategoryId, today: YMD, ctx: ValuationCtx, ownedBest?: RateInfo): RateInfo | null {
  const pool = catalog.filter(c => !ownedIds.includes(c.id) && c.status === 'open');
  const top = rankCards(pool, category, today, ctx)[0];
  if (!top) return null;
  if (ownedBest && score(top, ctx.mode) <= score(ownedBest, ctx.mode)) return null;
  return top;
}
