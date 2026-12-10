// Pure savings-goal maths: no storage, no React.
import { diffDays, parseYMD, type YMD } from '../dates';
import { MAX_CENTS, type Goal } from './types';

/** "12.5", "$1,200" -> cents (rounded). null when empty, negative, not a number or too big. Zero only if allowZero. */
export function parseCents(text: string, allowZero = false): number | null {
  const t = text.trim().replace(/^\$/, '').replace(/,/g, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const c = Math.round(Number(t) * 100);
  if (!Number.isFinite(c) || c > MAX_CENTS || c < 0 || (c === 0 && !allowZero)) return null;
  return c;
}
export const centsToText = (c: number) => String(c / 100);

/** Whole calendar months from today to the target date (a part month does not count). 0 when the date is today or has passed. */
export function monthsUntil(today: YMD, target: YMD): number {
  const [y, m, d] = parseYMD(today); const [ty, tm, td] = parseYMD(target);
  let n = (ty * 12 + tm) - (y * 12 + m);
  if (td < d) n -= 1;
  return Math.max(0, n);
}
export const datePassed = (today: YMD, target: YMD) => diffDays(today, target) < 0;
export const remainingCents = (g: Pick<Goal, 'targetCents' | 'savedCents'>) => Math.max(0, g.targetCents - g.savedCents);
export const isDone = (g: Pick<Goal, 'targetCents' | 'savedCents'>) => g.savedCents >= g.targetCents;
/** 0-100, whole number, clamped. */
export const progressPercent = (g: Pick<Goal, 'targetCents' | 'savedCents'>) => g.targetCents <= 0 ? 0 : Math.min(100, Math.max(0, Math.floor((g.savedCents / g.targetCents) * 100)));

/** What to save each month to finish in time. Whole cents rounded up, never negative, 0 when done. At least 1 month. */
export function monthlyNeeded(remaining: number, months: number): number {
  if (!(remaining > 0)) return 0;
  return Math.ceil(remaining / Math.max(1, months));
}
/** The month to name in "by <Month Year>": the target date's month. */
export const suggestion = (g: Goal, today: YMD): { cents: number; months: number } | null => {
  if (!g.targetDate || isDone(g) || datePassed(today, g.targetDate)) return null;
  const months = Math.max(1, monthsUntil(today, g.targetDate));
  return { cents: monthlyNeeded(remainingCents(g), months), months };
};

export type GoalStatus = 'done' | 'on-track' | 'behind' | null;
/** Done; or, with a date, "on track" when saved is at least the straight-line share of the time used so far. No date -> null. */
export function goalStatus(g: Goal, today: YMD): GoalStatus {
  if (isDone(g)) return 'done';
  if (!g.targetDate) return null;
  if (datePassed(today, g.targetDate)) return 'behind';
  const total = diffDays(g.createdAt, g.targetDate);
  if (total <= 0) return 'behind';
  const elapsed = Math.min(total, Math.max(0, diffDays(g.createdAt, today)));
  return g.savedCents * total >= g.targetCents * elapsed ? 'on-track' : 'behind';
}
