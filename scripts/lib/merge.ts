import { Card } from '../../src/lib/schema';
import type { LlmOutput, SourceText } from './extract';

export interface MergeResult { card: Card; verified: boolean }

/**
 * Merge validated LLM output over the existing card. Only keys the model actually emitted (rawCard) are applied;
 * arrays replace wholesale. Throws (zod) if the merged card is invalid.
 * confidence='verified' only when >=1 issuer source was fetched AND cited by the model.
 */
export function mergeCard(
  id: string, existing: Card | undefined, rawCard: Record<string, unknown>, out: LlmOutput,
  fetched: SourceText[], today: string,
): MergeResult {
  const issuerUrls = new Set(fetched.filter((s) => s.kind === 'issuer').map((s) => s.url));
  const cited = new Set([...Object.values(out.fieldSources), ...(out.card.sources ?? []).map((s) => s.url)]);
  const verified = [...issuerUrls].some((u) => cited.has(u));

  const patch: Record<string, unknown> = {};
  for (const k of Object.keys(rawCard)) if (k in out.card) patch[k] = (out.card as Record<string, unknown>)[k];
  const base = existing ? structuredClone(existing) : {};
  const merged: Record<string, unknown> = { ...base, ...patch, id };

  const urls = new Map<string, string | undefined>();
  for (const s of (existing?.sources ?? [])) urls.set(s.url, s.title);
  for (const s of (out.card.sources ?? [])) urls.set(s.url, s.title);
  for (const u of Object.values(out.fieldSources)) if (!urls.has(u)) urls.set(u, undefined);
  merged.sources = [...urls].map(([url, title]) => (title ? { url, title } : { url }));

  if (verified) { merged.confidence = 'verified'; merged.lastVerified = today; }
  else { merged.confidence = existing?.confidence ?? 'from-training-needs-check'; merged.lastVerified = existing?.lastVerified ?? today; }
  return { card: Card.parse(merged), verified };
}

export function staleCards(cards: Card[], now: Date, days = 90): { id: string; lastVerified: string; ageDays: number }[] {
  return cards
    .map((c) => ({ id: c.id, lastVerified: c.lastVerified, ageDays: Math.floor((now.getTime() - Date.parse(c.lastVerified + 'T00:00:00Z')) / 86400000) }))
    .filter((c) => c.ageDays > days);
}
