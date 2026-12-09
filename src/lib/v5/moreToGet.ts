// "More you can get": credits never used, categories where another card you own pays more, sleeping cards, and overlapping credits.
// Everything is rule-based, local, and friendly: it says what you COULD earn, never what you "missed".
import type { Card, CategoryId } from '../schema';
import { rateFor, type ValuationCtx } from '../earn';
import { annualValue } from '../periods';
import { annualRewardUsd, planSpend, type SpendProfile } from '../tools/planner';
import { moneyTitle, shortName, tileFor } from '../plain';
import type { YMD } from '../dates';
import type { WalletState } from '../store';
import { everUsed } from './usage';

export type SuggestionKind = 'unused' | 'better' | 'sleeping' | 'overlap';
export interface Suggestion { id: string; kind: SuggestionKind; title: string; body: string; to: string; valueUsd: number }
export interface MoreToGetOpts { owned: Card[]; wallet: Pick<WalletState, 'used' | 'usage' | 'openDates'>; spend: SpendProfile; today: YMD; ctx: ValuationCtx; creditPct: number }
export interface MoreToGet { unused: Suggestion[]; better: Suggestion[]; sleeping: Suggestion[]; overlap: Suggestion[]; all: Suggestion[] }

const usd0 = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

/** What a credit is "about", so two cards that both give (say) Uber money can be spotted. */
const BUCKETS: [string, RegExp, string][] = [
  ['uber', /uber/i, 'Uber money'], ['lyft', /lyft|rideshare/i, 'ride-share money'], ['clear', /clear/i, 'CLEAR'],
  ['global-entry', /global.?entry|tsa|precheck/i, 'a Global Entry or TSA PreCheck fee refund'],
  ['streaming', /streaming|digital.?entertainment|apple|music/i, 'streaming money'],
  ['hotel', /hotel|hilton|hyatt|resort|delta.?stays|bilt/i, 'hotel money'],
  ['airline', /airline|airfare|southwest|united|inflight|flight/i, 'airline money'],
  ['dining', /dining|resy|restaurant|grubhub|dunkin/i, 'dining money'],
  ['travel', /travel.?credit|travel/i, 'travel money'],
  ['walmart', /walmart/i, 'Walmart+'], ['peloton', /peloton/i, 'Peloton'],
];
export const bucketOf = (b: { id: string; name: string }): { id: string; words: string } | null => {
  const t = `${b.id} ${b.name}`;
  for (const [id, re, words] of BUCKETS) if (re.test(t)) return { id, words };
  return null;
};

export function moreToGet(o: MoreToGetOpts): MoreToGet {
  const { owned, wallet, spend, today, ctx } = o;
  const out: MoreToGet = { unused: [], better: [], sleeping: [], overlap: [], all: [] };
  if (!owned.length) return out;
  const ever = everUsed(wallet);

  // 1) credits that have never been ticked
  for (const c of owned) for (const b of c.benefits) {
    if (!(b.valueUsd > 0) || (b.expiresOn && b.expiresOn < today) || ever.has(`${c.id}|${b.id}`)) continue;
    const yearly = b.period === 'onetime' ? b.valueUsd : annualValue(b);
    out.unused.push({
      id: `unused-${c.id}-${b.id}`, kind: 'unused', valueUsd: yearly, to: '/free-money',
      title: `${moneyTitle(b)} is waiting on your ${shortName(c)}`,
      body: yearly > b.valueUsd ? `You haven’t used this one yet. Over a year it’s worth up to ${usd0(yearly)}.` : `You haven’t used this one yet. It’s worth up to ${usd0(yearly)}.`,
    });
  }
  out.unused.sort((a, b) => b.valueUsd - a.valueUsd);

  // 2) categories where another card of yours pays more than the one you'd normally swipe
  const plan = planSpend(owned, spend, today, ctx, o.creditPct);
  const normal = [...owned].sort((a, b) => rateFor(b, 'other', today, ctx).centsPerDollar - rateFor(a, 'other', today, ctx).centsPerDollar)[0];
  if (owned.length > 1) for (const r of plan.rows) {
    if (r.card.id === normal.id) continue;
    const normalAnnual = annualRewardUsd(rateFor(normal, r.category, today, ctx), r.monthly * 12);
    const gain = r.annual - normalAnnual;
    if (gain < 10) continue;
    const label = tileFor(r.category)?.label ?? r.category;
    out.better.push({
      id: `better-${r.category}`, kind: 'better', valueUsd: gain, to: `/which-card/${r.category}`,
      title: `${label}: use your ${shortName(r.card)}`,
      body: `That could earn you about ${usd0(gain)} more a year than your ${shortName(normal)}, for what you spend on ${label.toLowerCase()}.`,
    });
  }
  out.better.sort((a, b) => b.valueUsd - a.valueUsd);

  // 3) cards that are not the best pick for anything on the list
  if (owned.length > 1) {
    const winners = new Set(plan.rows.map(r => r.card.id));
    for (const c of owned) {
      if (winners.has(c.id)) continue;
      const free = c.benefits.reduce((s, b) => s + annualValue(b), 0);
      out.sleeping.push({
        id: `sleeping-${c.id}`, kind: 'sleeping', valueUsd: free, to: `/card/${c.id}`,
        title: `Your ${shortName(c)} is resting`,
        body: free > 0 ? `It isn’t the best pick for anything you spend on right now, but its free money (up to ${usd0(free)} a year) is still yours to use.`
          : c.annualFeeUsd > 0 ? `It isn’t the best pick for anything you spend on right now. Check if it’s worth its ${usd0(c.annualFeeUsd)} yearly fee.`
          : 'It isn’t the best pick for anything you spend on right now. With no yearly fee, it’s fine to keep it around.',
      });
    }
  }

  // 4) the same kind of credit on more than one card, and the same top rate on more than one card
  const groups = new Map<string, { words: string; items: { card: Card; value: number }[] }>();
  for (const c of owned) {
    const seen = new Set<string>();
    for (const b of c.benefits) {
      const k = bucketOf(b); if (!k || seen.has(k.id) || !(b.valueUsd > 0)) continue;
      seen.add(k.id);
      const total = c.benefits.filter(x => bucketOf(x)?.id === k.id).reduce((s, x) => s + annualValue(x), 0);
      const g = groups.get(k.id) ?? { words: k.words, items: [] }; g.items.push({ card: c, value: total }); groups.set(k.id, g);
    }
  }
  for (const [id, g] of groups) {
    if (g.items.length < 2) continue;
    const names = g.items.map(i => shortName(i.card));
    const list = names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
    const sum = g.items.reduce((s, i) => s + i.value, 0);
    out.overlap.push({
      id: `overlap-${id}`, kind: 'overlap', valueUsd: sum, to: '/free-money',
      title: `${g.words[0].toUpperCase()}${g.words.slice(1)} on ${g.items.length} of your cards`,
      body: `Your ${list} both give ${g.words}${sum > 0 ? `, up to ${usd0(sum)} a year together` : ''}. They stack, so use every one you can. If you only use one, the other is a spare.`,
    });
  }
  const tied = new Map<CategoryId, Card[]>();
  for (const r of plan.rows) {
    const rates = owned.map(c => ({ c, r: rateFor(c, r.category, today, ctx) }));
    const top = Math.max(...rates.map(x => x.r.centsPerDollar));
    const same = rates.filter(x => x.r.source !== 'base' && top - x.r.centsPerDollar < 0.05).map(x => x.c);
    if (same.length > 1) tied.set(r.category, same);
  }
  for (const [cat, cs] of tied) {
    const label = tileFor(cat)?.label ?? cat;
    out.overlap.push({
      id: `overlap-earn-${cat}`, kind: 'overlap', valueUsd: 0, to: `/which-card/${cat}`,
      title: `${label}: ${cs.length} cards pay the same`,
      body: `Your ${cs.map(shortName).join(' and ')} give about the same back on ${label.toLowerCase()}. You only need one of them for it.`,
    });
  }
  out.overlap.sort((a, b) => b.valueUsd - a.valueUsd);
  out.all = [...out.unused, ...out.better, ...out.sleeping, ...out.overlap];
  return out;
}
