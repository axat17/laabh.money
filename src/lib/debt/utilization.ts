// Credit utilization = what you owe on cards / the card limits. Bands use plain, never-shaming words.
import type { Debt } from './types';

export type UtilBand = 'great' | 'good' | 'fair' | 'high';
export interface UtilInfo { pct: number; band: UtilBand; label: string; note: string }

export const utilBand = (pct: number): UtilBand => (pct < 10 ? 'great' : pct < 30 ? 'good' : pct < 50 ? 'fair' : 'high');
const WORDS: Record<UtilBand, { label: string; note: string }> = {
  great: { label: 'Great', note: 'Under 10% of the limit.' },
  good: { label: 'Good', note: 'Under 30% of the limit.' },
  fair: { label: 'A bit high', note: 'Under 50% of the limit. Paying a little down helps.' },
  high: { label: 'High', note: '50% or more of the limit. Paying this down is a good first step.' },
};
export function utilization(balance: number, limit: number): UtilInfo | null {
  if (!(limit > 0) || !(balance >= 0)) return null;
  const pct = (balance / limit) * 100;
  const band = utilBand(pct);
  return { pct, band, ...WORDS[band] };
}
/** All cards that have a limit, added up. null when none do. */
export function overallUtilization(debts: Debt[]): UtilInfo | null {
  const cards = debts.filter(d => d.type === 'card' && d.limit);
  const limit = cards.reduce((s, d) => s + d.limit!, 0);
  return utilization(cards.reduce((s, d) => s + d.balance, 0), limit);
}
/** Balance that gets a limit to a target percent (e.g. 30). */
export const balanceForUtil = (limit: number, targetPct: number): number => Math.floor((limit * targetPct) / 100);
