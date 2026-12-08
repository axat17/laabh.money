import type { ExtractResult } from './extract';
import type { AppliedChange } from './policy';
import type { NewsMatch } from './rss';
import type { PageChange } from './snapshot';
import { truncate } from './text';

export interface Failure { cardId: string; url: string; reason: string; blocked: boolean }
export interface WatchFindings {
  today: string; mode: 'online' | 'offline'; write: boolean;
  cardsChecked: number; pagesFetched: number; pagesTotal: number;
  pageChanges: { cardId: string; change: PageChange }[];
  extractions: Map<string, ExtractResult[]>;
  changes: AppliedChange[];
  verifiedBumped: string[];
  failures: Failure[];
  stale: { id: string; lastVerified: string; ageDays: number }[];
  news: NewsMatch[];
  feedFailures: { feed: string; reason: string }[];
  errors: string[];
  notes: string[];
}

/** Things a human should look at (drives the "needs a human look" issue). Stale cards alone do not count. */
export function needsAttention(f: WatchFindings): boolean {
  const unknown = [...f.extractions.values()].flat().some((r) => r.status === 'unknown');
  return f.news.length > 0 || f.failures.length > 0 || f.feedFailures.length > 0 || f.errors.length > 0
    || f.pageChanges.some((p) => p.change.kind === 'changed') || f.changes.length > 0 || unknown;
}

export function summarize(f: WatchFindings) {
  const ex = [...f.extractions.values()].flat();
  return {
    today: f.today, mode: f.mode,
    pageChanges: f.pageChanges.filter((p) => p.change.kind === 'changed').length,
    newBaselines: f.pageChanges.filter((p) => p.change.kind === 'new').length,
    autoUpdates: f.changes.filter((c) => c.applied).length,
    disagreements: f.changes.length,
    proposed: f.changes.filter((c) => c.proposed).length,
    extractorsFound: ex.filter((r) => r.status === 'found').length,
    extractorsUnknown: ex.filter((r) => r.status === 'unknown').length,
    fetchFailures: f.failures.length, blocked: f.failures.filter((x) => x.blocked).length,
    stale: f.stale.length, news: f.news.length, errors: f.errors.length,
    attention: needsAttention(f),
  };
}

const q = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

export function formatReport(f: WatchFindings): string {
  const s = summarize(f);
  const L: string[] = [`# Card watch report: ${f.today}`, ''];
  L.push(`Mode: ${f.mode}${f.write ? ', --write' : ', dry run'} · cards checked: ${f.cardsChecked} · pages fetched: ${f.pagesFetched}/${f.pagesTotal}`, '');
  L.push('| Page changes | Auto-updates | Disagreements | Unknown extractors | Fetch failures (blocked) | Stale cards | News |', '|---|---|---|---|---|---|---|');
  L.push(`| ${s.pageChanges} | ${s.autoUpdates} | ${s.disagreements} | ${s.extractorsUnknown} | ${s.fetchFailures} (${s.blocked}) | ${s.stale} | ${s.news} |`, '');
  if (f.errors.length) L.push('## Errors', ...f.errors.map((e) => `- ${e}`), '');

  if (f.changes.length) {
    L.push('## Extractor disagreements', '', 'One unambiguous value, attributed to this card, found on the issuer page that differs from `cards.json`. ' +
      'Only the annual fee is ever auto-applied; signup bonus and benefit values are **proposed** (report-only, never written): update them by hand if they are right. ' +
      (f.write ? 'Rows marked **applied** were written to `public/data/cards.json` in this PR: check each against the page.' : 'Dry run: nothing written.'), '');
    L.push('| Card | Field | cards.json | Page says | Applied | Source |', '|---|---|---|---|---|---|');
    for (const c of f.changes) L.push(`| ${c.cardId} | \`${c.field}\` | ${c.current ?? '_(missing)_'} | **${c.found}** | ${c.applied ? (f.write ? 'applied' : 'would apply') : c.proposed ? 'proposed (not written)' : `no: ${q(c.why ?? '')}`} | ${c.urls.join(' ')} |`);
    L.push('');
    for (const c of f.changes) L.push(`- ${c.cardId} \`${c.field}\` context: "${q(truncate(c.snippet, 220))}"`);
    if (f.changes.some((c) => c.field === 'signupBonus.amount')) L.push('', '_A bonus amount differs: if you update it by hand, also review `signupBonus.estValueUsd` and `note`._');
    L.push('');
  }
  if (f.verifiedBumped.length) L.push(`lastVerified set to ${f.today} (all extractors matched): ${f.verifiedBumped.join(', ')}`, '');

  if (f.pageChanges.some((p) => p.change.kind === 'changed')) {
    L.push('## Page changes', '', 'Watched text near fee/credit/bonus keywords changed since the last snapshot. `[-old-]` `{+new+}`.', '');
    for (const { cardId, change } of f.pageChanges.filter((p) => p.change.kind === 'changed')) {
      L.push(`### ${cardId}`, `<${change.url}>`, '');
      change.diffs.slice(0, 8).forEach((d) => L.push('```text', truncate(d, 700), '```'));
      if (change.diffs.length > 8) L.push(`_…and ${change.diffs.length - 8} more changed sections._`);
      L.push('');
    }
  }
  const baselines = [...new Set(f.pageChanges.filter((p) => p.change.kind === 'new').map((p) => p.cardId))];
  if (baselines.length) L.push(`New baseline snapshots (first time seen, nothing to compare): ${baselines.join(', ')}`, '');

  const unknown = [...f.extractions.entries()].flatMap(([id, rs]) => rs.filter((r) => r.status === 'unknown').map((r) => ({ id, r })));
  if (unknown.length) {
    L.push('## Extractors that could not decide (fail closed)', '', 'No value was changed for these. If the page changed wording, update the regex in `scripts/watch/sources.json`.', '');
    for (const { id, r } of unknown) if (r.status === 'unknown') L.push(`- ${id} \`${r.field}\`: ${r.reason}${r.values.length ? ` (saw ${r.values.join(', ')})` : ''}`);
    L.push('');
  }
  if (f.failures.length) {
    L.push('## Fetch failures', '', 'Some issuers block automated requests. We report and move on; we never try to get around a block.', '');
    for (const x of f.failures) L.push(`- ${x.cardId}: ${x.url}: ${x.blocked ? '**blocked** ' : ''}${x.reason}`);
    L.push('');
  }
  if (f.news.length) {
    L.push('## News mentioning our cards', '');
    for (const n of f.news) L.push(`- [${q(n.item.title)}](${n.item.link}) (${n.item.feed}${n.item.date ? `, ${n.item.date}` : ''}): ${n.cardIds.join(', ')}`);
    L.push('');
  }
  if (f.feedFailures.length) L.push('## Feed failures', ...f.feedFailures.map((x) => `- ${x.feed}: ${x.reason}`), '');
  if (f.stale.length) {
    L.push(`## Stale cards (lastVerified > 90 days)`, '', f.stale.map((x) => `${x.id} (${x.ageDays}d)`).join(', '), '');
  }
  if (f.notes.length) L.push('## Notes', ...f.notes.map((n) => `- ${n}`), '');
  L.push('---', '_Generated by `npm run watch` (rule-based, no AI). Only the annual fee is ever auto-applied, and only when the issuer page shows one unambiguous value for this card; everything else needs a human. Check every changed value against the linked page before merging._');
  return L.join('\n') + '\n';
}
