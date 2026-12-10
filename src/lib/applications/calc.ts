import { addDays, addMonths, diffDays, fmt, parseYMD, type YMD } from '../dates';
import type { IcsEvent } from '../ics';
import type { Application } from './types';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = (m: number) => MONTHS[m - 1];

/** The date an account counts from: the opened date, else the applied date. */
export const countedDate = (a: Application): YMD => a.opened ?? a.applied;
/** Approved, personal, and opened within the last 24 months. Exactly 24 months ago still counts; a day earlier does not. */
export function countsFor24(a: Application, today: YMD): boolean {
  if (a.outcome !== 'approved' || !a.personal) return false;
  const d = countedDate(a);
  return d <= today && d >= addMonths(today, -24);
}
export const counted = (apps: Application[], today: YMD) => apps.filter(a => countsFor24(a, today));
export const countLast24 = (apps: Application[], today: YMD) => counted(apps, today).length;

/** The first day a counted card no longer counts (24 months after it was opened, plus one day). */
export const dropOffDate = (a: Application): YMD => addDays(addMonths(countedDate(a), 24), 1);
/** Drop-off dates of counted cards, soonest first. */
export const dropOffs = (apps: Application[], today: YMD): YMD[] => counted(apps, today).map(dropOffDate).sort();

export type Band = 'under' | 'at' | 'over';
/** Under the limit, exactly at it, or over it. */
export const bandOf = (n: number, limit = 5): Band => n < limit ? 'under' : n === limit ? 'at' : 'over';
export const prettyLong = (s: YMD) => { const [y, m, d] = parseYMD(s); return `${monthName(m)} ${d}, ${y}`; };

/** Plain words for the Chase 5/24 status, plus when the count next goes down. */
export function chaseStatus(apps: Application[], today: YMD, limit = 5): { count: number; band: Band; text: string; dropText: string | null } {
  const count = countLast24(apps, today), band = bandOf(count, limit), drops = dropOffs(apps, today);
  const text = band === 'under' ? `Under the line. You are ${limit - count} away from ${limit}.`
    : band === 'at' ? 'Right at the line. Chase may decline a new application.' : 'Over the line. Chase may decline a new application.';
  const need = count - (limit - 1); // cards that must drop off to get back under the line
  const dropText = count === 0 ? null : need > 0 ? `You drop to ${limit - 1} on ${prettyLong(drops[need - 1])}.` : `Your oldest counted card drops off on ${prettyLong(drops[0])}.`;
  return { count, band, text, dropText };
}

/** Newest first, by applied date, then the one added last. */
export const sortApps = (apps: Application[]): Application[] =>
  apps.map((a, i) => ({ a, i })).sort((x, y) => y.a.applied.localeCompare(x.a.applied) || y.i - x.i).map(x => x.a);

// ---- yearly fees ----
/** The fee month: the chosen month, or (when "same month I opened it") the month of the newest approved application. */
export function feeMonthFor(cardId: string, choice: number | undefined, apps: Application[]): number | null {
  if (choice && choice > 0) return choice;
  const approved = apps.filter(a => a.cardId === cardId && a.outcome === 'approved').sort((x, y) => countedDate(y).localeCompare(countedDate(x)))[0];
  return approved ? parseYMD(countedDate(approved))[1] : null;
}
/** First day of the next time the month comes round (the current month counts). */
export function nextFeeDate(month: number, today: YMD): YMD {
  const [y, m] = parseYMD(today);
  return fmt(month >= m ? y : y + 1, month, 1);
}
/** Days until the fee month; 0 while it is that month. */
export const daysToFee = (month: number, today: YMD) => parseYMD(today)[1] === month ? 0 : diffDays(today, nextFeeDate(month, today));

export interface FeeRow { cardId: string; name: string; fee: number; month: number | null; choice: number | undefined; date: YMD | null; days: number | null }
/** Cards with a yearly fee, soonest first; cards with no month last. */
export function feeRows(cards: { id: string; name: string; annualFeeUsd: number }[], feeMonths: Record<string, number>, apps: Application[], today: YMD): FeeRow[] {
  const rows = cards.filter(c => c.annualFeeUsd > 0).map((c, i) => {
    const month = feeMonthFor(c.id, feeMonths[c.id], apps);
    const row: FeeRow = { cardId: c.id, name: c.name, fee: c.annualFeeUsd, month, choice: feeMonths[c.id], date: month ? nextFeeDate(month, today) : null, days: month ? daysToFee(month, today) : null };
    return { i, row };
  });
  return rows.sort((a, b) => (a.row.days ?? Infinity) - (b.row.days ?? Infinity) || a.i - b.i).map(x => x.row);
}
export const feeText = (r: FeeRow) => r.month == null ? 'Set the month' : `Fee of $${r.fee} posts in ${monthName(r.month)} (${r.days === 0 ? 'this month' : r.days === 1 ? 'in 1 day' : `in ${r.days} days`})`;

/** One yearly event per card with a known month, on the first of that month. */
export function feeEvents(rows: FeeRow[]): IcsEvent[] {
  return rows.flatMap(r => r.month == null || r.date == null ? [] : [{
    uid: `fee-${r.cardId}`, date: r.date, rrule: 'FREQ=YEARLY', summary: `${r.name}: yearly fee of $${r.fee} posts this month`,
    description: 'Decide if the card is still worth it before the fee posts. Set up by PerkPilot on this device.',
  }]);
}
