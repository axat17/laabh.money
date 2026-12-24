// Weekly check-in, milestones and the year look-back. Rules: it only ever counts free money people already have,
// never spending, never compares people, and a skipped week costs nothing (totals only go up).
import type { BenefitInstance } from '../benefits';
import { addDays, diffDays, monthName, parseYMD, type YMD } from '../dates';
import type { IcsEvent } from '../ics';
import { upcomingDeadlines } from '../plain';
import type { Card } from '../schema';
import type { WalletState } from '../store';
import { inYear, usedEntries, type UsedEntry } from '../v5/usage';
import { MAX_WEEKS, type HabitsState } from './store';

/** The Monday of the week `d` is in. */
export function weekOf(d: YMD): YMD {
  const [y, m, day] = parseYMD(d);
  return addDays(d, -((new Date(Date.UTC(y, m - 1, day)).getUTCDay() + 6) % 7));
}
export const checkedIn = (h: HabitsState, today: YMD) => h.weeks.includes(weekOf(today));
export function addCheckIn(h: HabitsState, today: YMD): HabitsState {
  const w = weekOf(today);
  return h.weeks.includes(w) ? h : { ...h, weeks: [...h.weeks, w].sort().slice(-MAX_WEEKS) };
}
/** Weeks in a row up to this week. Not having checked in yet this week doesn't break it. */
export function weeksInRow(h: HabitsState, today: YMD): number {
  const set = new Set(h.weeks);
  let w = weekOf(today), n = 0;
  if (!set.has(w)) w = addDays(w, -7);
  while (set.has(w)) { n++; w = addDays(w, -7); }
  return n;
}
/** Kind words about check-ins. Never says a run was lost. */
export function checkInWords(h: HabitsState, today: YMD): string {
  const row = weeksInRow(h, today), all = h.weeks.length;
  if (!all) return 'Your first check-in takes about a minute.';
  if (row >= 2) return `${row} weeks in a row.`;
  return `You’ve checked in ${all === 1 ? 'once' : `${all} times`}.`;
}

export const CHECK_IN_MAX = 5;
export const CHECK_IN_DAYS = 45;
/** What a check-in asks about: unused free money that ends soonest, a handful at most. */
export const checkInQueue = (items: BenefitInstance[], today: YMD): BenefitInstance[] =>
  upcomingDeadlines(items, today, Infinity).filter(i => diffDays(today, i.endDate!) <= CHECK_IN_DAYS).slice(0, CHECK_IN_MAX);

// ---------------------------------------------------------------- milestones
export const MONEY_STEPS = [25, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
export const moneyStepText = (n: number) => `$${n.toLocaleString('en-US')} of free money used`;
export interface Milestone { id: string; label: string; done: boolean }
type W = Pick<WalletState, 'cardIds' | 'used' | 'usage'>;
const sum = (e: UsedEntry[]) => Math.round(e.reduce((s, x) => s + x.valueUsd, 0) * 100) / 100;

/** All the free money ever ticked off. */
export const totalUsed = (cards: Card[], wallet: W) => sum(usedEntries(cards, wallet));
export interface NextStep { from: number; to: number; left: number; pct: number }
export function nextStep(total: number): NextStep | null {
  const to = MONEY_STEPS.find(s => s > total);
  if (!to) return null;
  const from = [...MONEY_STEPS].reverse().find(s => s <= total) ?? 0;
  return { from, to, left: Math.ceil(to - total), pct: Math.min(100, Math.round((total / to) * 100)) };
}
/** The biggest money milestone passed when the total goes from `before` to `after`, if any. */
export const crossed = (before: number, after: number): number | null => [...MONEY_STEPS].reverse().find(s => s > before && s <= after) ?? null;

export function milestones(cards: Card[], wallet: W, h: HabitsState, today: YMD): Milestone[] {
  const entries = usedEntries(cards, wallet), total = sum(entries);
  const thisYear = entries.filter(e => inYear(e, parseYMD(today)[0]));
  const paid = cards.some(c => c.annualFeeUsd > 0 && wallet.cardIds.includes(c.id) && sum(thisYear.filter(e => e.cardId === c.id)) >= c.annualFeeUsd);
  const next = nextStep(total)?.to;
  return [
    { id: 'first-card', label: 'Added your first card', done: wallet.cardIds.length > 0 },
    { id: 'first-use', label: 'Used your first free money', done: entries.length > 0 },
    ...MONEY_STEPS.filter(s => s <= total || s === next).map(s => ({ id: `money-${s}`, label: moneyStepText(s), done: s <= total })),
    { id: 'fee', label: 'Free money covered a card’s whole yearly fee', done: paid },
    { id: 'weeks-4', label: '4 weekly check-ins', done: h.weeks.length >= 4 },
    { id: 'weeks-12', label: '12 weekly check-ins', done: h.weeks.length >= 12 },
  ];
}

// ---------------------------------------------------------------- the year so far
export interface YearLook { year: number; total: number; count: number; months: { month: number; label: string; value: number }[]; best: UsedEntry | null; topCardId: string | null; topCardValue: number }
export function yearLook(cards: Card[], wallet: W, year: number): YearLook {
  const e = usedEntries(cards, wallet).filter(x => inYear(x, year));
  const byMonth = new Map<number, number>(), byCard = new Map<string, number>();
  for (const x of e) {
    const m = parseYMD(x.date!)[1];
    byMonth.set(m, (byMonth.get(m) ?? 0) + x.valueUsd);
    byCard.set(x.cardId, (byCard.get(x.cardId) ?? 0) + x.valueUsd);
  }
  const top = [...byCard].sort((a, b) => b[1] - a[1])[0];
  return {
    year, total: sum(e), count: e.length, months: [...byMonth].sort((a, b) => a[0] - b[0]).map(([month, value]) => ({ month, label: monthName(month), value })),
    best: [...e].sort((a, b) => b.valueUsd - a.valueUsd)[0] ?? null, topCardId: top?.[0] ?? null, topCardValue: top?.[1] ?? 0,
  };
}
/** What "Share my year" sends: one total, no card names. */
export const shareText = (y: YearLook) => `I used $${Math.round(y.total).toLocaleString('en-US')} of free money from my credit cards in ${y.year}. PerkPilot reminds me before it runs out. It’s free: https://perkpilot.app`;

/** A calendar event every week, starting the next Sunday. */
export function weeklyReminder(today: YMD): IcsEvent {
  return { uid: 'weekly-check-in', date: addDays(weekOf(today), 6), rrule: 'FREQ=WEEKLY', summary: 'PerkPilot: 1-minute check-in', description: 'See which free money from your cards runs out soon: https://perkpilot.app/#/check-in' };
}
