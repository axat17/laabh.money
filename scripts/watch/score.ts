/* Agreement scoring and proposal building.
   Confidence per field:
     high   = ≥2 different strategies agree on the value, or a structured source attributed to this card by name
     medium = one non-structured strategy, attributed to this card by name (own name is the nearest card name)
     low    = anything else that still has exactly one value (unattributed page-level match, or a conflict that
              only this card's own-name matches resolve)
   Conflicting values that own-name matches cannot resolve => no proposal, listed as a conflict in the summary. */
import type { Card } from '../../src/lib/schema';
import type { Candidate, Strategy } from './strategies';
import { truncate } from './text';

export type Confidence = 'low' | 'medium' | 'high';
export interface Decision { field: string; value: unknown; confidence: Confidence; strategies: Strategy[]; evidence: Candidate[] }
export interface Conflict { field: string; values: unknown[]; strategies: Strategy[] }

const key = (v: unknown) => JSON.stringify(v);
const RANK: Record<Confidence, number> = { low: 0, medium: 1, high: 2 };

export function decide(cands: Candidate[]): { decisions: Decision[]; conflicts: Conflict[] } {
  const byField = new Map<string, Candidate[]>();
  for (const c of cands) byField.set(c.field, [...(byField.get(c.field) ?? []), c]);
  const decisions: Decision[] = []; const conflicts: Conflict[] = [];
  for (const [field, cs] of byField) {
    const values = new Map<string, Candidate[]>();
    for (const c of cs) values.set(key(c.value), [...(values.get(key(c.value)) ?? []), c]);
    let pick: Candidate[] | undefined; let capped = false;
    if (values.size === 1) pick = cs;
    else {
      const own = cs.filter((c) => c.own);
      const ownVals = new Set(own.map((c) => key(c.value)));
      if (ownVals.size === 1) { pick = values.get([...ownVals][0]); capped = true; }
    }
    if (!pick) { conflicts.push({ field, values: [...values.values()].map((v) => v[0].value), strategies: [...new Set(cs.map((c) => c.strategy))] }); continue; }
    const strategies = [...new Set(pick.map((c) => c.strategy))].sort();
    let confidence: Confidence = 'low';
    if (strategies.length >= 2 || pick.some((c) => c.strategy === 'structured' && c.own)) confidence = 'high';
    else if (pick.some((c) => c.own)) confidence = 'medium';
    if (capped) confidence = 'low';
    decisions.push({ field, value: pick[0].value, confidence, strategies, evidence: pick });
  }
  return { decisions, conflicts };
}

export interface Proposal {
  kind: 'card'; itemId: string; path: string[]; currentValue: unknown; proposedValue: unknown;
  evidence: string; sourceUrl: string; confidence: Confidence;
}

/** Where a field lives in the card JSON, and its current value. undefined = not proposable (observation only). */
export function locate(card: Card, field: string): { path: string[]; current: unknown } | undefined {
  if (field === 'annualFeeUsd' || field === 'foreignTxFeePct' || field === 'firstYearAnnualFeeWaived' || field === 'baseEarn') return { path: [field], current: (card as any)[field] };
  if (field.startsWith('signupBonus.')) {
    if (!card.signupBonus) return undefined; // a whole new bonus is proposed separately (needs all four parts)
    const k = field.slice(12); return { path: ['signupBonus', k], current: (card.signupBonus as any)[k] };
  }
  if (field.startsWith('earn.')) {
    const idx = card.earn.map((e, i) => ({ e, i })).filter(({ e }) => e.category === field.slice(5) && !e.rotating);
    if (idx.length !== 1) return undefined; // missing or split by channel ("via portal" vs "direct"): a human decides
    return { path: ['earn', String(idx[0].i), 'multiplier'], current: idx[0].e.multiplier };
  }
  if (field.startsWith('benefits.')) {
    const i = card.benefits.findIndex((b) => b.id === field.slice(9));
    return i < 0 ? undefined : { path: ['benefits', String(i), 'valueUsd'], current: card.benefits[i].valueUsd };
  }
  return undefined;
}

export function evidenceText(d: Decision): string {
  const lines = [`[${d.confidence}; strategies: ${d.strategies.join('+')}]`];
  for (const s of d.strategies) {
    const c = d.evidence.find((e) => e.strategy === s)!;
    lines.push(`${s}${c.own ? ' (names this card)' : ''}: ${truncate(c.snippet, 500)}`);
  }
  return truncate(lines.join('\n'), 2000);
}

const PERIODS: Record<string, number> = { monthly: 12, quarterly: 4, semiannual: 2 };
/** Readings that are far more often a misread page than a real change. They go to the summary for a human, never to the
 *  inbox as a one-tap "accept" (Dec 2026 dry run: $895 -> $0 fees, $10 a month -> $120, 4x -> 20x "total" points). */
export function implausible(card: Card, d: Decision, current: unknown): string | undefined {
  const now = Number(current), next = Number(d.value);
  if (d.field === 'annualFeeUsd' && now > 0) {
    if (next === 0) return 'a $0 fee is usually another card, an extra-user card or a first-year offer';
    if (next > now * 2 || next < now / 2) return 'the fee would more than double or halve';
  }
  if (d.field === 'firstYearAnnualFeeWaived' && d.value === true) {
    if (!card.annualFeeUsd) return 'the card has no yearly fee to waive';
    if (d.confidence !== 'high') return 'a free first year needs two sources that agree';
  }
  if (d.field.startsWith('benefits.') && now > 0) {
    const b = card.benefits.find((x) => x.id === d.field.slice(9)); const n = PERIODS[b?.period ?? ''];
    if (n && next === now * n) return `that is the yearly total of the same $${now} ${b!.period} credit`;
    if (next > now * 3 || next < now / 3) return 'the credit would change more than three times over';
  }
  if ((d.field.startsWith('earn.') || d.field === 'baseEarn') && now > 0) {
    if (next > now * 2 || next - now > 4) return 'probably a "total" rate that adds hotel status points or a travel-website rate';
  }
  if (d.field === 'signupBonus.unit' && d.value !== 'usd' && card.rewardType !== 'cashback' && d.value !== card.rewardType) return `this card earns ${card.rewardType}`;
  return undefined;
}

/** The same bonus or fee "found" on 3+ cards of one bank is page furniture (a banner, a shared footer), not card facts. */
export function dropBoilerplate(ps: Proposal[], issuerOf: (id: string) => string): { proposals: Proposal[]; dropped: string[] } {
  const k = (p: Proposal) => `${issuerOf(p.itemId)}|${p.path.join('.')}|${key(p.proposedValue)}`;
  const shared = (p: Proposal) => p.path[0] === 'signupBonus' || p.path[0] === 'annualFeeUsd' || p.path[0] === 'firstYearAnnualFeeWaived';
  const ids = new Map<string, Set<string>>();
  for (const p of ps) if (shared(p)) ids.set(k(p), (ids.get(k(p)) ?? new Set()).add(p.itemId));
  const bad = new Set([...ids].filter(([, s]) => s.size >= 3).map(([x]) => x));
  return {
    proposals: ps.filter((p) => !shared(p) || !bad.has(k(p))),
    dropped: [...bad].map((x) => `${x.split('|').slice(1).join(' = ')} was read on ${ids.get(x)!.size} ${x.split('|')[0]} cards at once: ignored as shared page text`),
  };
}

/** Turn decisions for one card into proposals (only values that differ from the catalog). */
export function proposalsFor(card: Card, decisions: Decision[]): { proposals: Proposal[]; observations: string[] } {
  const proposals: Proposal[] = []; const observations: string[] = [];
  const src = (d: Decision) => d.evidence.find((e) => e.url.startsWith('https://'))?.url;
  for (const d of decisions) {
    if (d.field === 'introApr') { observations.push('page advertises a 0% intro APR'); continue; }
    if (d.field === 'firstYearAnnualFeeWaived' && card.firstYearAnnualFeeWaived) continue;
    const loc = locate(card, d.field);
    if (!loc) { if (!d.field.startsWith('signupBonus.')) observations.push(`${d.field} = ${JSON.stringify(d.value)} on the page (${d.confidence}); no single catalog field to compare`); continue; }
    if (key(loc.current) === key(d.value)) continue;
    const odd = implausible(card, d, loc.current);
    if (odd) { observations.push(`${d.field}: page seems to say ${key(d.value)}, catalog has ${key(loc.current)}; not suggested (${odd})`); continue; }
    const url = src(d); if (!url) continue;
    proposals.push({ kind: 'card', itemId: card.id, path: loc.path, currentValue: loc.current ?? null, proposedValue: d.value, evidence: evidenceText(d), sourceUrl: url, confidence: d.confidence });
  }
  // A card without a signup bonus in the catalog: propose the whole object only when all four parts were read.
  if (!card.signupBonus) {
    const parts = ['amount', 'unit', 'spendUsd', 'months'].map((k) => decisions.find((d) => d.field === `signupBonus.${k}`));
    if (parts.every(Boolean)) {
      const conf = parts.reduce<Confidence>((m, d) => (RANK[d!.confidence] < RANK[m] ? d!.confidence : m), 'high');
      const url = src(parts[0]!);
      if (url) proposals.push({ kind: 'card', itemId: card.id, path: ['signupBonus'], currentValue: null,
        proposedValue: { amount: parts[0]!.value, unit: parts[1]!.value, spendUsd: parts[2]!.value, months: parts[3]!.value, note: 'Read from the issuer page by the card watch; check the offer.' },
        evidence: evidenceText(parts[0]!), sourceUrl: url, confidence: conf });
    }
  }
  return { proposals, observations };
}

/** Final payload: valid shape only, de-duplicated, high confidence first, at most `max`. */
export function finalizeProposals(ps: Proposal[], max = 500): { proposals: Proposal[]; dropped: number } {
  const ok = ps.filter((p) => /^[a-z0-9][a-z0-9-]{0,79}$/.test(p.itemId) && Array.isArray(p.path) && p.path.every((x) => typeof x === 'string')
    && /^https:\/\//.test(p.sourceUrl) && p.proposedValue !== undefined);
  const seen = new Set<string>(); const uniq: Proposal[] = [];
  for (const p of ok) { const k = `${p.itemId}|${p.path.join('.')}|${key(p.proposedValue)}`; if (!seen.has(k)) { seen.add(k); uniq.push({ ...p, evidence: truncate(p.evidence, 2000) }); } }
  uniq.sort((a, b) => RANK[b.confidence] - RANK[a.confidence] || (a.path.length === 0 ? 1 : 0) - (b.path.length === 0 ? 1 : 0));
  return { proposals: uniq.slice(0, max), dropped: Math.max(0, uniq.length - max) };
}
