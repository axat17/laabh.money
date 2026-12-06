import type { Benefit } from './schema';
import { addDays, addMonths, diffDays, fmt, parseYMD, type YMD } from './dates';

export type PeriodName = Benefit['period'];
export interface PeriodWindow { key: string; start: YMD; end: YMD /* inclusive last day */ }

const MONTHS: Record<Exclude<PeriodName, 'onetime'>, number> = { monthly: 1, quarterly: 3, semiannual: 6, annual: 12, multiyear: 48 };
export const PERIOD_ORDER: PeriodName[] = ['monthly', 'quarterly', 'semiannual', 'annual', 'multiyear', 'onetime'];
export const PERIOD_LABEL: Record<PeriodName, string> = {
  monthly: 'Monthly', quarterly: 'Quarterly', semiannual: 'Twice a year', annual: 'Annual', multiyear: 'Every few years', onetime: 'One-time',
};
export const periodsPerYear = (p: PeriodName): number => p === 'onetime' ? 0 : 12 / MONTHS[p];
/** Annual face value of one benefit (one-time credits are excluded; multi-year assumed 4 years). */
export const annualValue = (b: Pick<Benefit, 'valueUsd' | 'period'>) => b.valueUsd * periodsPerYear(b.period);

export function calendarKey(period: Exclude<PeriodName, 'onetime'>, y: number, m: number): string {
  const mm = String(m).padStart(2, '0');
  switch (period) {
    case 'monthly': return `${y}-${mm}`;
    case 'quarterly': return `${y}-Q${Math.floor((m - 1) / 3) + 1}`;
    case 'semiannual': return `${y}-H${m <= 6 ? 1 : 2}`;
    case 'annual': return `${y}`;
    case 'multiyear': { const s = y - (y % 4); return `${s}-${s + 3}`; }
  }
}

/**
 * The reset window containing `today`. Calendar basis resets on Jan 1 / quarter starts etc.
 * Anniversary basis cycles from the card open date (needs `openDate`, else null).
 * Feb 29 open dates anniversary on Feb 28 in non-leap years.
 */
export function windowFor(period: PeriodName, basis: Benefit['resetBasis'], today: YMD, openDate?: YMD): PeriodWindow | null {
  if (period === 'onetime') return { key: 'once', start: '0000-01-01', end: '9999-12-31' };
  const months = MONTHS[period];
  const [y, m] = parseYMD(today);
  if (basis === 'calendar') {
    let startYear = y, startMonth: number;
    if (period === 'multiyear') { startYear = y - (y % 4); startMonth = 1; }
    else startMonth = Math.floor((m - 1) / months) * months + 1;
    const start = fmt(startYear, startMonth, 1);
    return { key: calendarKey(period, y, m), start, end: addDays(addMonths(start, months), -1) };
  }
  if (!openDate) return null;
  const [oy, om] = parseYMD(openDate);
  let k = Math.floor(((y - oy) * 12 + (m - om)) / months);
  while (addMonths(openDate, (k + 1) * months) <= today) k++;
  while (addMonths(openDate, k * months) > today) k--;
  const start = addMonths(openDate, k * months);
  const nextStart = addMonths(openDate, (k + 1) * months);
  return { key: `anniv-${start}`, start, end: addDays(nextStart, -1) };
}

/** All windows overlapping [from, to]. */
export function windowsBetween(period: PeriodName, basis: Benefit['resetBasis'], from: YMD, to: YMD, openDate?: YMD): PeriodWindow[] {
  const out: PeriodWindow[] = [];
  let cursor = from;
  for (let i = 0; i < 500; i++) {
    const w = windowFor(period, basis, cursor, openDate);
    if (!w || w.start > to) break;
    out.push(w);
    if (period === 'onetime' || w.end >= to) break;
    cursor = addDays(w.end, 1);
  }
  return out;
}

export const daysLeftIn = (w: PeriodWindow, today: YMD) => diffDays(today, w.end);
