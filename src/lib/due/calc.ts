import { addDays, daysInMonth, diffDays, fmt, parseYMD, type YMD } from '../dates';
import type { DueDetails } from './types';

/** Next date (today included) that falls on this day of the month. Days 29-31 use the month's last day in shorter months. */
export function nextOccurrence(day: number, from: YMD): YMD {
  const [y, m, d] = parseYMD(from);
  const thisMonth = Math.min(day, daysInMonth(y, m));
  if (thisMonth >= d) return fmt(y, m, thisMonth);
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  return fmt(ny, nm, Math.min(day, daysInMonth(ny, nm)));
}
export const daysUntil = (from: YMD, to: YMD) => diffDays(from, to);

/** Whole percent of the limit in use (rounded). Null when there is no limit or no balance. */
export function utilizationPct(balanceCents: number | undefined, limitCents: number | undefined): number | null {
  if (balanceCents == null || !limitCents || limitCents <= 0) return null;
  return Math.round(balanceCents * 100 / limitCents);
}
export type Band = 'good' | 'okay' | 'high';
/** Under 30% good, 30 to 50% okay, over 50% high. */
export const bandOf = (pct: number): Band => pct < 30 ? 'good' : pct <= 50 ? 'okay' : 'high';

export const hasAny = (d: DueDetails | undefined) => !!d && (d.limitCents != null || d.balanceCents != null || d.closingDay != null || d.dueDay != null);

/** Totals across cards that have both a limit and a balance. Null when none do. */
export function summarize(details: DueDetails[]): { limitCents: number; balanceCents: number; pct: number } | null {
  const both = details.filter(d => d.limitCents && d.balanceCents != null);
  if (!both.length) return null;
  const limitCents = both.reduce((s, d) => s + d.limitCents!, 0);
  const balanceCents = both.reduce((s, d) => s + d.balanceCents!, 0);
  return { limitCents, balanceCents, pct: utilizationPct(balanceCents, limitCents)! };
}

/** Soonest due date first; cards without a due day last (original order kept). */
export function sortByDue<T>(items: T[], dueDayOf: (t: T) => number | undefined, today: YMD): T[] {
  const key = (t: T) => { const d = dueDayOf(t); return d ? daysUntil(today, nextOccurrence(d, today)) : Infinity; };
  return items.map((t, i) => ({ t, i, k: key(t) })).sort((a, b) => a.k - b.k || a.i - b.i).map(x => x.t);
}

export function dueText(days: number): string {
  return days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : `Due in ${days} days`;
}

/** Parse "12,500" or "1250.50" to cents; null if not a valid amount. */
export function parseMoney(text: string, allowZero: boolean): number | null {
  const t = text.trim().replace(/^\$/, '').replace(/,/g, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const c = Math.round(Number(t) * 100);
  if (!Number.isFinite(c) || c > 1_000_000_000 || c < 0 || (c === 0 && !allowZero)) return null;
  return c;
}
export { addDays };
