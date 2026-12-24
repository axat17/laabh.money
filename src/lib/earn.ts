import type { Card, CategoryId, Currency, Earn, RotatingQuarter } from './schema';
import { BRANDS, otherBonusCovers, storeIsBrand, type BrandId } from './brands';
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
  notes: string[];
  /** The note of the earn entry used (e.g. "US supermarkets"), if any. */
  note?: string;
  /** A higher rate you only get when booking through the bank's travel website ("Booked via Chase Travel").
   *  Never used for ranking — shown as an extra line ("Or $X back per $100 if you book through Chase Travel"). */
  portal?: { multiplier: number; centsPerDollar: number; where: string };
  /** A higher rate that only counts at one brand ("Hilton hotels"). Like `portal`: an extra line, never used for ranking.
   *  When the store IS that brand, its rate is the headline instead and this is empty. */
  brand?: { id: BrandId; multiplier: number; centsPerDollar: number; where: string };
  rotatingNext?: RotatingQuarter;
  reason: string;
}

const PARENT: Partial<Record<CategoryId, CategoryId>> = { flights: 'travel', hotels: 'travel', transit: 'travel' };

/** True when an earn entry only applies when you book through the bank's own travel website
 *  ("Booked via Chase Travel", "Hotels via Capital One Travel", "via CitiTravel.com"). Entries that ALSO count when booked
 *  directly ("Booked directly with airlines or via Amex Travel") are normal purchases. */
export function isPortalNote(note: string | undefined | null): boolean {
  if (!note || /\bdirect(ly)?\b/i.test(note)) return false;
  return /\bportal\b/i.test(note) || /\b(via|through)\b[^;]*\btravel\b/i.test(note) || /citi ?travel|travel cent(er|re)/i.test(note);
}
/** "Booked via Chase Travel; 2x on other travel" -> "Chase Travel". */
export function portalWhere(note: string): string {
  const m = note.match(/\b(?:via|through)\s+([^;,]+?)(?:\s+(?:incl\.?|including|only)\b[^;]*)?\s*(?:;|,|$)/i);
  return m ? m[1].trim() : 'the bank’s travel website';
}
/** "…; 2x on other travel" -> 2 (the normal rate the same entry gives when NOT booked through the portal). */
const otherTravelRate = (note: string) => { const m = note.match(/(\d+(?:\.\d+)?)x on other travel/i); return m ? Number(m[1]) : undefined; };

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

/** Effective earn for one card in one category (headline first-dollar rate, with cap info).
 *  Pass the store name when there is one: brand-only bonuses ("Delta purchases") count only there. */
export function rateFor(card: Card, category: CategoryId, today: YMD, ctx: ValuationCtx, store?: string): RateInfo {
  const cpp = cppFor(card, ctx);
  type Cand = { mult: number; earn?: Earn; rot?: RotatingQuarter; source: RateInfo['source']; viaParent?: boolean };
  const cands: Cand[] = [];
  const portals: Cand[] = [];
  const brands: Earn[] = [];
  // A rotating bonus tagged "other" means a few specific odd stores (e.g. donations) — never "everything else".
  const covers = (r: RotatingQuarter | undefined) => (category === 'other' && !otherBonusCovers(r?.label, store) ? undefined : r);
  const active = covers(activeRotating(card, today));
  const consider = (cat: CategoryId, viaParent: boolean) => {
    for (const e of card.earn) {
      if (e.brand) { if (e.category === cat && !viaParent && !storeIsBrand(store, e.brand)) brands.push(e); continue; }
      if (e.category !== cat) continue;
      if (e.rotating) { if (active && active.categories.includes(cat)) cands.push({ mult: active.multiplier, earn: e, rot: active, source: 'rotating', viaParent }); }
      else if (isPortalNote(e.note)) {
        portals.push({ mult: e.multiplier, earn: e, source: viaParent ? 'parent' : 'earn', viaParent });
        const other = otherTravelRate(e.note!);
        if (other != null) cands.push({ mult: other, source: viaParent ? 'parent' : 'earn', viaParent });
      } else cands.push({ mult: e.multiplier, earn: e, source: viaParent ? 'parent' : 'earn', viaParent });
    }
    if (active && active.categories.includes(cat) && !card.earn.some(e => e.category === cat && e.rotating))
      cands.push({ mult: active.multiplier, rot: active, source: 'rotating', viaParent });
  };
  consider(category, false);
  const parent = PARENT[category];
  const general = cands.length;
  for (const e of card.earn) if (e.brand && storeIsBrand(store, e.brand)) cands.push({ mult: e.multiplier, earn: e, source: 'earn' });
  if (!general && parent) consider(parent, true);
  else if (parent) for (const e of card.earn) if (e.category === parent && !e.rotating && !e.brand && isPortalNote(e.note)) portals.push({ mult: e.multiplier, earn: e, source: 'parent', viaParent: true });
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
      notes, note: best.earn?.note ?? undefined, rotatingNext: undefined,
    };
  } else {
    // base earn; a lower earn entry for this category (e.g. 1x) is still base
    r = { card, category, multiplier: card.baseEarn, cpp, centsPerDollar: card.baseEarn * cpp, source: 'base', notes };
  }
  const portal = portals.sort((a, b) => b.mult - a.mult)[0];
  if (portal && portal.mult > r.multiplier) {
    r.portal = { multiplier: portal.mult, centsPerDollar: portal.mult * cpp, where: portalWhere(portal.earn!.note!) };
    notes.push(`${fmtX(portal.mult)} when ${portal.earn!.note![0].toLowerCase()}${portal.earn!.note!.slice(1)}.`);
  }
  const brand = brands.sort((a, b) => b.multiplier - a.multiplier)[0];
  if (brand && brand.multiplier > r.multiplier) {
    r.brand = { id: brand.brand!, multiplier: brand.multiplier, centsPerDollar: brand.multiplier * cpp, where: BRANDS[brand.brand!].where };
    notes.push(`${fmtX(brand.multiplier)} ${r.brand.where}.`);
  }
  const nextRot = covers(upcomingRotating(card, today));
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
