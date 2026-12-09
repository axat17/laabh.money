// Local notifications for free-money deadlines (iOS/Android app only; no server, nothing leaves the phone).
// Uses the same deadline logic as the calendar (.ics) export: buildInstances() end dates + settings.leadDays (default 7 and 1).
import { buildInstances } from '../benefits';
import { addDays, type YMD } from '../dates';
import { moneyTitle } from '../plain';
import type { Card } from '../schema';
import type { WalletState } from '../store';
import { isNative } from './platform';

export const NOTIFY_HOUR = 9;
/** iOS keeps at most 64 pending local notifications per app; stay under it. */
export const MAX_PENDING = 60;
/** Our notification ids live in [ID_BASE, ID_BASE + 2^30) so we never cancel anything else. */
const ID_BASE = 0x40000000;

export interface PlannedNotification { id: number; at: Date; title: string; body: string; key: string }

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) & 0x3fffffff; };
const atHour = (d: YMD, hour = NOTIFY_HOUR) => { const [y, m, day] = d.split('-').map(Number); return new Date(y, m - 1, day, hour, 0, 0, 0); };
const pad = (n: number) => String(n).padStart(2, '0');
export const localYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` as YMD;

/**
 * One notification per (deadline date, lead time) for unused, unexpired free money, at 9:00 local time,
 * grouped when several credits end on the same day. Pure (pass `now`).
 */
export function planDeadlineNotifications(cards: Card[], wallet: Pick<WalletState, 'cardIds' | 'openDates' | 'used' | 'settings'>, now: Date, opts: { leadDays?: number[]; max?: number } = {}): PlannedNotification[] {
  const today = localYmd(now);
  const leads = [...new Set(opts.leadDays ?? wallet.settings.leadDays)].filter(n => n >= 0).sort((a, b) => b - a);
  const byDate = new Map<YMD, { title: string; value: number }[]>();
  for (const i of buildInstances(cards, wallet, today)) {
    if (i.used || i.expired || !i.endDate || i.endDate >= '9999' || i.endDate < today) continue;
    const list = byDate.get(i.endDate) ?? [];
    list.push({ title: moneyTitle(i.benefit), value: i.benefit.valueUsd });
    byDate.set(i.endDate, list);
  }
  const out: PlannedNotification[] = [];
  for (const [end, items] of byDate) {
    items.sort((a, b) => b.value - a.value);
    const total = items.reduce((s, x) => s + x.value, 0);
    for (const n of leads) {
      const when = atHour(addDays(end, -n));
      if (when.getTime() <= now.getTime()) continue;
      const days = n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
      const title = items.length === 1 ? `${items[0].title} ends ${days}` : `$${Math.round(total)} of free money ends ${days}`;
      const names = items.slice(0, 3).map(x => x.title).join(', ') + (items.length > 3 ? ` and ${items.length - 3} more` : '');
      const body = items.length === 1 ? 'Use it before it is gone. Open PerkPilot to see how.' : `${names}. Open PerkPilot to see how to use them.`;
      const key = `${end}|${n}`;
      out.push({ id: ID_BASE + hash(key), at: when, title, body, key });
    }
  }
  out.sort((a, b) => a.at.getTime() - b.at.getTime());
  return out.slice(0, opts.max ?? MAX_PENDING);
}

export type NotifyPermission = 'granted' | 'denied' | 'prompt' | 'unsupported';
export const notificationsSupported = () => isNative();

const plugin = async () => (await import('@capacitor/local-notifications')).LocalNotifications;
const norm = (s: string): NotifyPermission => (s === 'granted' ? 'granted' : s === 'denied' ? 'denied' : 'prompt');

/** Current permission without asking. 'unsupported' on the website. */
export async function notificationPermission(): Promise<NotifyPermission> {
  if (!isNative()) return 'unsupported';
  try { return norm((await (await plugin()).checkPermissions()).display); } catch { return 'unsupported'; }
}
/** Show the system prompt (call from a button such as "Remind me before free money runs out"). */
export async function requestNotificationPermission(): Promise<NotifyPermission> {
  if (!isNative()) return 'unsupported';
  try { return norm((await (await plugin()).requestPermissions()).display); } catch { return 'unsupported'; }
}

async function cancelOurs(LN: Awaited<ReturnType<typeof plugin>>) {
  const pending = await LN.getPending();
  const ours = pending.notifications.filter(n => n.id >= ID_BASE).map(n => ({ id: n.id }));
  if (ours.length) await LN.cancel({ notifications: ours });
}

/** Replace all of PerkPilot's pending reminders with `plan`. No-op on the web or without permission. Returns how many were scheduled. */
export async function scheduleDeadlineNotifications(plan: PlannedNotification[]): Promise<number> {
  if (!isNative()) return 0;
  const LN = await plugin();
  if (norm((await LN.checkPermissions()).display) !== 'granted') return 0;
  await cancelOurs(LN);
  if (!plan.length) return 0;
  await LN.schedule({ notifications: plan.map(p => ({ id: p.id, title: p.title, body: p.body, schedule: { at: p.at, allowWhileIdle: true }, extra: { route: '#/free-money' } })) });
  return plan.length;
}
/** Cancel all of PerkPilot's pending reminders (e.g. when the person turns reminders off). */
export async function cancelDeadlineNotifications(): Promise<void> {
  if (!isNative()) return;
  await cancelOurs(await plugin());
}

let tapWired = false;
/** Tapping a reminder opens the Free money screen. */
export async function wireNotificationTaps(): Promise<void> {
  if (!isNative() || tapWired) return;
  tapWired = true;
  const LN = await plugin();
  await LN.addListener('localNotificationActionPerformed', a => {
    const route = (a.notification.extra as { route?: string } | undefined)?.route;
    if (route && route.startsWith('#/')) location.hash = route;
  });
}
