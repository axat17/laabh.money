import type { Card } from '../../src/lib/schema';
import { getField, setField, type ExtractResult } from './extract';

export interface Disagreement { cardId: string; field: string; current: number | undefined; found: number; urls: string[]; snippet: string }
export interface AppliedChange extends Disagreement { applied: boolean; proposed?: boolean; why?: string }
export interface PolicyResult { cards: Card[]; changes: AppliedChange[]; verifiedBumped: string[] }

/** The only fields the bot may write. Signup bonuses and benefit amounts are report-only ("proposed"): offers vary by
 *  channel/targeting and pages compare sibling cards, so a human always decides those. */
export const AUTO_APPLY_FIELDS: ReadonlySet<string> = new Set(['annualFeeUsd']);

/**
 * Auto-update policy (the ONLY way the bot edits card data):
 *  - a value is written only when the field is in AUTO_APPLY_FIELDS (annual fee only) AND its extractor returned
 *    `found` (one unambiguous value attributed to this card on its issuer page) AND it differs from cards.json
 *    AND the field already exists (we never add or delete fields/benefits);
 *  - any other differing `found` value is reported as "proposed" and never written;
 *  - lastVerified is set to `today` only for cards with confidence 'verified' whose extractors ALL returned `found`
 *    with no unapplied (proposed) difference, and only if something was written or the date is older than
 *    `refreshAfterDays` (avoids a PR every day);
 *  - confidence is never changed. Everything else is left for a human.
 */
export function applyPolicy(
  cards: Card[], results: Map<string, ExtractResult[]>, today: string, refreshAfterDays = 30,
): PolicyResult {
  const out = structuredClone(cards);
  const changes: AppliedChange[] = []; const verifiedBumped: string[] = [];
  for (const card of out) {
    const rs = results.get(card.id);
    if (!rs?.length) continue;
    let wrote = false; let pending = false;
    for (const r of rs) {
      if (r.status !== 'found') continue;
      const current = getField(card, r.field);
      if (current === r.value) continue;
      const d: Disagreement = { cardId: card.id, field: r.field, current, found: r.value, urls: r.urls, snippet: r.snippet };
      if (current === undefined) { changes.push({ ...d, applied: false, why: 'field/benefit not in cards.json (never auto-created)' }); pending = true; continue; }
      if (!AUTO_APPLY_FIELDS.has(r.field)) { changes.push({ ...d, applied: false, proposed: true, why: 'proposed: report-only field, never auto-applied' }); pending = true; continue; }
      setField(card, r.field, r.value);
      changes.push({ ...d, applied: true });
      wrote = true;
    }
    const allFound = rs.every((r) => r.status === 'found');
    const age = (Date.parse(today) - Date.parse(card.lastVerified)) / 86400000;
    if (allFound && !pending && card.confidence === 'verified' && card.lastVerified !== today && (wrote || age > refreshAfterDays)) {
      card.lastVerified = today;
      verifiedBumped.push(card.id);
    }
  }
  return { cards: out, changes, verifiedBumped };
}

export function staleCards(cards: Card[], now: Date, days = 90): { id: string; lastVerified: string; ageDays: number }[] {
  return cards
    .map((c) => ({ id: c.id, lastVerified: c.lastVerified, ageDays: Math.floor((now.getTime() - Date.parse(c.lastVerified + 'T00:00:00Z')) / 86400000) }))
    .filter((c) => c.ageDays > days);
}
