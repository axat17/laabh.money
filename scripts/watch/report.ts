import type { Proposal } from './score';
import { truncate } from './text';

export interface Failure { cardId: string; url: string; reason: string; blocked: boolean }
export interface Summary {
  version: 2; today: string; mode: 'online' | 'offline'; dryRun: boolean; catalogSource: string; sourcesSource: string;
  cards: { inCatalog: number; checked: number; daily: number; weekly: number; noSource: string[] };
  pages: { fetched: number; total: number; rendered: number };
  proposals: { total: number; high: number; medium: number; low: number; newCards: number; dropped: number };
  stale: { id: string; lastVerified: string; ageDays: number }[];
  fetchFailures: Record<string, Failure[]>;
  pageChanged: { cardId: string; url: string; diff: string[] }[];
  conflicts: { cardId: string; field: string; values: unknown[]; strategies: string[] }[];
  observations: { cardId: string; text: string }[];
  discovery: { issuer: string; listed: number; known: number; possible: { name: string; url: string; like: string; score: number }[]; new: { name: string; url: string }[]; failures: string[] }[];
  cfpb: { csvUrl?: string; rows: number; matched: number; columns?: Record<string, string | undefined>; unmatchedProducts: string[]; error?: string } | null;
  news: { title: string; link: string; cardIds: string[] }[];
  errors: string[]; notes: string[];
}

/** Keep the summary well under watch_runs' 256 KB limit. */
export function capSummary(s: Summary, maxBytes = 200_000): Summary {
  const out: Summary = structuredClone(s);
  const lists: (keyof Summary)[] = ['observations', 'pageChanged', 'conflicts', 'news', 'stale', 'errors', 'notes'];
  let n = 400;
  while (JSON.stringify(out).length > maxBytes && n >= 10) {
    for (const k of lists) if (Array.isArray(out[k])) (out as any)[k] = (s[k] as unknown[]).slice(0, n);
    if (out.cfpb) out.cfpb.unmatchedProducts = s.cfpb!.unmatchedProducts.slice(0, n);
    for (const d of out.discovery) { d.possible = d.possible.slice(0, n); d.new = d.new.slice(0, n); }
    n = Math.floor(n / 2);
  }
  return out;
}

const q = (s: unknown) => String(typeof s === 'string' ? s : JSON.stringify(s)).replace(/\|/g, '\\|').replace(/\n/g, ' ');

export function formatReport(s: Summary, proposals: Proposal[], submitted: string): string {
  const L: string[] = [`# Card watch: ${s.today}`, ''];
  L.push(`Mode: ${s.mode}${s.dryRun ? ' · **dry run** (nothing sent)' : ''} · catalog: ${s.catalogSource} · sources: ${s.sourcesSource}`, '');
  L.push(`Cards checked: ${s.cards.checked}/${s.cards.inCatalog} (daily ${s.cards.daily}, weekly ${s.cards.weekly}) · pages ${s.pages.fetched}/${s.pages.total} (rendered ${s.pages.rendered})`, '');
  L.push('| Suggestions | high | medium | low | new cards | page changed, no value change | conflicts | fetch failures | stale cards |', '|---|---|---|---|---|---|---|---|---|');
  const fails = Object.values(s.fetchFailures).flat();
  L.push(`| ${s.proposals.total} | ${s.proposals.high} | ${s.proposals.medium} | ${s.proposals.low} | ${s.proposals.newCards} | ${s.pageChanged.length} | ${s.conflicts.length} | ${fails.length} | ${s.stale.length} |`, '');
  L.push(submitted, '');
  if (s.errors.length) L.push('## Errors', ...s.errors.map((e) => `- ${e}`), '');
  if (proposals.length) {
    L.push('## Suggestions', '', '| Card | Field | Now | Proposed | Confidence | Source |', '|---|---|---|---|---|---|');
    for (const p of proposals.slice(0, 300)) L.push(`| ${p.itemId} | \`${p.path.length ? p.path.join('.') : '(new card)'}\` | ${p.path.length ? q(p.currentValue) : ''} | ${p.path.length ? `**${q(p.proposedValue)}**` : q((p.proposedValue as any).name)} | ${p.confidence} | ${p.sourceUrl} |`);
    if (proposals.length > 300) L.push(`_…and ${proposals.length - 300} more._`);
    L.push('');
  }
  if (s.pageChanged.length) {
    L.push('## Page changed, no value change (look)', '');
    for (const c of s.pageChanged) { L.push(`- ${c.cardId}: <${c.url}>`); c.diff.slice(0, 2).forEach((d) => L.push(`  - \`${truncate(q(d), 300)}\``)); }
    L.push('');
  }
  if (s.conflicts.length) L.push('## Conflicting values (no suggestion made)', ...s.conflicts.map((c) => `- ${c.cardId} \`${c.field}\`: ${c.values.map((v) => q(v)).join(' vs ')} (${c.strategies.join(', ')})`), '');
  for (const d of s.discovery) {
    if (!d.new.length && !d.possible.length && !d.failures.length) continue;
    L.push(`## Discovery: ${d.issuer} (${d.listed} listed, ${d.known} known)`);
    d.new.forEach((n) => L.push(`- NEW: ${n.name} <${n.url}>`));
    d.possible.forEach((p) => L.push(`- maybe ${p.like} (${p.score.toFixed(2)}): ${p.name} <${p.url}>`));
    d.failures.forEach((f) => L.push(`- failed: ${f}`));
    L.push('');
  }
  if (s.cfpb) L.push('## CFPB TCCP cross-check', s.cfpb.error ? `- ${s.cfpb.error}` : `- ${s.cfpb.csvUrl}: ${s.cfpb.rows} rows, ${s.cfpb.matched} catalog cards matched; ${s.cfpb.unmatchedProducts.length} issuer products not in catalog${s.cfpb.unmatchedProducts.length ? `: ${s.cfpb.unmatchedProducts.slice(0, 40).join('; ')}` : ''}`, '');
  if (fails.length) {
    L.push('## Fetch failures by issuer', '', 'Blocks are reported, never worked around.', '');
    for (const [iss, fs] of Object.entries(s.fetchFailures)) L.push(`- **${iss}** (${fs.length}): ${fs.slice(0, 8).map((f) => `${f.cardId} ${f.blocked ? '**blocked** ' : ''}${f.reason}`).join('; ')}`);
    L.push('');
  }
  if (s.stale.length) L.push('## Stale cards', s.stale.map((x) => `${x.id} (${x.ageDays}d)`).join(', '), '');
  if (s.observations.length) L.push('## Observations', ...s.observations.slice(0, 150).map((o) => `- ${o.cardId}: ${q(o.text)}`), '');
  if (s.news.length) L.push('## News', ...s.news.map((n) => `- [${q(n.title)}](${n.link}): ${n.cardIds.join(', ')}`), '');
  if (s.cards.noSource.length) L.push(`Cards without a watch source: ${s.cards.noSource.join(', ')}`, '');
  if (s.notes.length) L.push('## Notes', ...s.notes.map((n) => `- ${n}`), '');
  L.push('---', '_Generated by `npm run watch` (rule-based, no AI). Nothing is changed automatically: every value is a suggestion the owner accepts or rejects in Admin → Suggestions._');
  return L.join('\n') + '\n';
}
