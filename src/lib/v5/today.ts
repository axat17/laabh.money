// Home "Today" panel: 1-3 rule-based items. No AI, no network.
import type { Card, CategoryId } from '../schema';
import type { BenefitInstance } from '../benefits';
import { rankCards, type ValuationCtx } from '../earn';
import { money100, moneyTitle, per100, shortName, tileFor, endsIn } from '../plain';
import type { YMD } from '../dates';
import type { SpendProfile } from '../tools/planner';
import { moreToGet, type MoreToGetOpts } from './moreToGet';

export interface TodayItem { id: string; kind: 'ending' | 'best' | 'tip'; title: string; body: string; to: string; cta: string }
export interface TodayOpts extends Omit<MoreToGetOpts, 'owned'> { owned: Card[]; instances: BenefitInstance[]; spend: SpendProfile }

/** The categories you spend the most on (or everyday ones when you haven't told us). */
export function commonCategories(spend: SpendProfile, n = 3): CategoryId[] {
  const rows = Object.entries(spend).filter(([c, v]) => v > 0 && c !== 'other' && tileFor(c)).sort((a, b) => b[1] - a[1]);
  const top = rows.slice(0, n).map(([c]) => c as CategoryId);
  for (const c of ['groceries', 'dining', 'gas'] as CategoryId[]) if (top.length < n && !top.includes(c)) top.push(c);
  return top;
}

export function todayItems(o: TodayOpts): TodayItem[] {
  const items: TodayItem[] = [];
  const soon = o.instances.filter(i => !i.used && !i.expired && i.benefit.valueUsd > 0 && i.expiringSoon && i.daysLeft != null && i.daysLeft >= 0)
    .sort((a, b) => (a.daysLeft! - b.daysLeft!) || b.benefit.valueUsd - a.benefit.valueUsd);
  if (soon.length) {
    const i = soon[0], total = soon.reduce((s, x) => s + x.benefit.valueUsd, 0);
    items.push({
      id: 'ending', kind: 'ending', to: '/free-money', cta: 'Use it',
      title: soon.length > 1 ? `${money100(total)} of free money ends soon` : `${moneyTitle(i.benefit)} ${endsIn(i.daysLeft!)}`,
      body: soon.length > 1 ? `Next up: ${moneyTitle(i.benefit)} from your ${shortName(i.card)}, ${endsIn(i.daysLeft!)}.` : `It’s from your ${shortName(i.card)}. Tick it off when you use it.`,
    });
  }
  if (o.owned.length) {
    const cats = commonCategories(o.spend);
    const parts = cats.map(c => {
      const best = rankCards(o.owned, c, o.today, o.ctx)[0];
      return best ? `${tileFor(c)?.label ?? c}: ${shortName(best.card)} (${money100(per100(best))} per $100)` : null;
    }).filter(Boolean);
    if (parts.length) items.push({ id: 'best', kind: 'best', to: '/which-card', cta: 'See all', title: 'Best card for everyday things', body: parts.join(' · ') });
  }
  const more = moreToGet(o).all;
  const tip = more.find(s => s.kind !== 'sleeping') ?? more[0];
  if (tip && items.length < 3) items.push({ id: 'tip', kind: 'tip', to: '/more-to-get', cta: 'More you can get', title: tip.title, body: tip.body });
  return items.slice(0, 3);
}
