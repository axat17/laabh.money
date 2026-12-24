// Subscriptions: which of your cards' credits pay for each one, or else the best card to pay with.
import type { Benefit, Card } from '../schema';
import { rateFor, type ValuationCtx } from '../earn';
import { annualValue } from '../periods';
import { per100 } from '../plain';
import type { YMD } from '../dates';
import type { Subscription } from './subscriptionsSchema';

export interface SubMatch { card: Card; benefit: Benefit; kind: 'covers' | 'maybe'; note?: string; coveredYear: number }
export interface SubResult {
  sub: Subscription; monthlyUsd: number; yearlyUsd: number;
  matches: SubMatch[]; coveredYear: number; coveredMonth: number; fullyCovered: boolean;
  payWith: { card: Card; per100: number } | null;
}
export interface SubTotals { monthlyUsd: number; yearlyUsd: number; coveredMonth: number; coveredYear: number; youPayMonth: number }

/**
 * Walks the person's subscriptions in order. A credit's yearly value is a shared pot: once Disney+ uses $120 of a $300 credit,
 * Hulu can only use what is left. Only matches written in subscriptions.json AND present on a card they own are claimed.
 */
export function matchSubscriptions(selected: { sub: Subscription; monthlyUsd: number }[], owned: Card[], today: YMD, ctx: ValuationCtx): { rows: SubResult[]; totals: SubTotals } {
  const pot = new Map<string, number>();
  const rows: SubResult[] = selected.map(({ sub, monthlyUsd }) => {
    const yearlyUsd = monthlyUsd * 12;
    let left = yearlyUsd;
    const matches: SubMatch[] = [];
    for (const c of sub.credits) {
      const card = owned.find(x => x.id === c.cardId);
      const benefit = card?.benefits.find(b => b.id === c.benefitId);
      if (!card || !benefit || benefit.valueUsd <= 0 || (benefit.expiresOn && benefit.expiresOn < today)) continue;
      const k = `${card.id}|${benefit.id}`;
      const avail = pot.get(k) ?? annualValue(benefit);
      const take = c.kind === 'covers' ? Math.max(0, Math.min(avail, left)) : 0;
      pot.set(k, avail - take); left -= take;
      matches.push({ card, benefit, kind: c.kind, note: c.note, coveredYear: take });
    }
    const coveredYear = matches.reduce((s, m) => s + m.coveredYear, 0);
    const best = owned.length ? owned.map(c => rateFor(c, sub.category, today, ctx, sub.name)).sort((a, b) => b.centsPerDollar - a.centsPerDollar || a.card.annualFeeUsd - b.card.annualFeeUsd)[0] : null;
    return {
      sub, monthlyUsd, yearlyUsd, matches, coveredYear, coveredMonth: coveredYear / 12, fullyCovered: coveredYear >= yearlyUsd - 0.5,
      payWith: best ? { card: best.card, per100: per100(best) } : null,
    };
  });
  const yearlyUsd = rows.reduce((s, r) => s + r.yearlyUsd, 0), coveredYear = rows.reduce((s, r) => s + r.coveredYear, 0);
  return { rows, totals: { monthlyUsd: yearlyUsd / 12, yearlyUsd, coveredMonth: coveredYear / 12, coveredYear, youPayMonth: (yearlyUsd - coveredYear) / 12 } };
}
