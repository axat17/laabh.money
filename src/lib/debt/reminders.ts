// "Remind me" for due days: events for the calendar (.ics) file and local notifications. Nothing leaves the device.
import type { IcsEvent } from '../ics';
import type { YMD } from '../dates';
import type { PlannedNotification } from '../native/notifications';
import type { Debt } from './types';
import { money } from './money';

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (y: number, m0: number, d: number) => `${y}-${pad(m0 + 1)}-${pad(d)}` as YMD;

/** The next date (today or later) falling on `dueDay`. */
export function nextDueDate(dueDay: number, today: Date): YMD {
  const y = today.getFullYear(), m = today.getMonth();
  const thisMonth = new Date(y, m, dueDay);
  return thisMonth.getTime() >= new Date(y, m, today.getDate()).getTime() ? ymd(y, m, dueDay) : ymd(m === 11 ? y + 1 : y, (m + 1) % 12, dueDay);
}
/** Monthly repeating all-day events for debts with a due day and "Remind me" on. */
export function debtEvents(debts: Debt[], today: Date): IcsEvent[] {
  return debts.filter(d => d.remind && d.dueDay).map(d => ({
    uid: `debt-${d.id}`, date: nextDueDate(d.dueDay!, today), rrule: 'FREQ=MONTHLY',
    summary: `Payment due: ${d.name} (${money(d.minPayment)} minimum)`, description: 'Pay at least the smallest monthly payment on time. Set up by PerkPilot on this device.',
  }));
}

const ID_BASE = 0x40000000;
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) & 0x3fffffff; };
/** One notification at 9:00, 2 days before each due date for the next 3 months. Ids sit in the same range as the free-money reminders. */
export function planDebtNotifications(debts: Debt[], now: Date, monthsAhead = 3): PlannedNotification[] {
  const out: PlannedNotification[] = [];
  for (const d of debts) {
    if (!d.remind || !d.dueDay) continue;
    for (let k = 0; k <= monthsAhead; k++) {
      const due = new Date(now.getFullYear(), now.getMonth() + k, d.dueDay, 9, 0, 0, 0);
      const at = new Date(due.getFullYear(), due.getMonth(), due.getDate() - 2, 9, 0, 0, 0);
      if (at.getTime() <= now.getTime()) continue;
      const key = `debt|${d.id}|${due.getFullYear()}-${due.getMonth()}`;
      out.push({ id: ID_BASE + hash(key), at, key, title: `${d.name} payment due in 2 days`, body: `Pay at least ${money(d.minPayment)} by the ${d.dueDay}${suffix(d.dueDay)}.` });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}
const suffix = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
