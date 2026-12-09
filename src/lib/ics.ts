import type { Card } from './schema';
import { addDays, parseYMD, type YMD } from './dates';
import { windowFor, type PeriodName } from './periods';
import type { WalletState } from './store';

/** Generic all-day event; the tools agent can add its own (rotating activation, bonus deadlines, ...). */
export interface IcsEvent {
  uid: string; date: YMD; summary: string; description?: string;
  /** RRULE body without "RRULE:" e.g. "FREQ=MONTHLY;BYMONTHDAY=-1" */
  rrule?: string;
}
const compact = (d: YMD) => d.replace(/-/g, '');
export const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/** Fold at 75 octets per RFC 5545 (continuation lines start with a space). */
export function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = []; let cur = ''; let bytes = 0; let limit = 75;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > limit) { out.push(cur); cur = ''; bytes = 0; limit = 74; }
    cur += ch; bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}
const stamp = (now: Date) => now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function buildIcs(events: IcsEvent[], opts: { leadDays: number[]; now: Date; calName?: string }): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PerkPilot//Benefit reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(opts.calName ?? 'PerkPilot card benefits')}`];
  const leads = [...new Set(opts.leadDays)].filter(n => n >= 0).sort((a, b) => b - a);
  for (const e of events) {
    lines.push('BEGIN:VEVENT', `UID:${e.uid}@perkpilot`, `DTSTAMP:${stamp(opts.now)}`,
      `DTSTART;VALUE=DATE:${compact(e.date)}`, `DTEND;VALUE=DATE:${compact(addDays(e.date, 1))}`);
    if (e.rrule) lines.push(`RRULE:${e.rrule}`);
    lines.push(`SUMMARY:${esc(e.summary)}`);
    if (e.description) lines.push(`DESCRIPTION:${esc(e.description)}`);
    lines.push('TRANSP:TRANSPARENT');
    for (const n of leads) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.summary + (n ? ` (in ${n} day${n === 1 ? '' : 's'})` : ''))}`, `TRIGGER:-P${n}D`, 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

const MONTHS_OF: Record<Exclude<PeriodName, 'onetime'>, number> = { monthly: 1, quarterly: 3, semiannual: 6, annual: 12, multiyear: 48 };

/** Events marking the last day to use each unused-able benefit. Calendar resets recur via RRULE; anniversary ones are expanded for ~2 years. */
export function benefitEvents(cards: Card[], wallet: Pick<WalletState, 'cardIds' | 'openDates'>, today: YMD): IcsEvent[] {
  const out: IcsEvent[] = [];
  for (const id of wallet.cardIds) {
    const card = cards.find(c => c.id === id);
    if (!card) continue;
    for (const b of card.benefits) {
      const summary = `Last day to use: ${card.name} - ${b.name} ($${b.valueUsd})`;
      const description = [b.description, b.howToUse, b.enrollmentRequired ? 'Enrollment required.' : ''].filter(Boolean).join(' ');
      const uid = `${card.id}-${b.id}`;
      if (b.expiresOn && b.expiresOn >= today && (b.period === 'onetime' || b.period === 'multiyear')) {
        out.push({ uid: `${uid}-expiry`, date: b.expiresOn, summary, description }); continue;
      }
      if (b.period === 'onetime') continue;
      const months = MONTHS_OF[b.period];
      const w = windowFor(b.period, b.resetBasis, today, wallet.openDates[card.id]);
      if (!w) continue; // anniversary credit without an open date
      if (b.resetBasis === 'calendar' && b.period !== 'multiyear') {
        const [, em] = parseYMD(w.end);
        const rr = months === 12 ? `FREQ=YEARLY;BYMONTH=${em};BYMONTHDAY=-1` : `FREQ=MONTHLY;INTERVAL=${months};BYMONTHDAY=-1`;
        out.push({ uid, date: w.end, summary, description, rrule: b.expiresOn ? `${rr};UNTIL=${compact(b.expiresOn)}` : rr });
      } else {
        const count = Math.max(1, Math.ceil(24 / months));
        let cursor = w;
        for (let i = 0; i < count; i++) {
          if (b.expiresOn && cursor.end > b.expiresOn) break;
          out.push({ uid: `${uid}-${cursor.key}`, date: cursor.end, summary, description });
          cursor = windowFor(b.period, b.resetBasis, addDays(cursor.end, 1), wallet.openDates[card.id])!;
        }
      }
    }
  }
  return out;
}
