/* Cross-check source: CFPB "Terms of Credit Card Plans" (TCCP) survey. US government work = public domain.
   Semiannual; column names vary between releases, so headers are matched loosely. Used as a 4th "strategy"
   (annual fee only) for agreement scoring, and to list issuer products the catalog does not have. */
import type { Card } from '../../src/lib/schema';
import { dice, nameTokens } from './discover';
import type { Candidate } from './strategies';

/** Newest-looking .csv link on the survey page (absolute https URL). */
export function findCsvLink(html: string, base: string): string | undefined {
  const links = [...html.matchAll(/href=["']([^"']+\.csv(?:\?[^"']*)?)["']/gi)].map((m) => { try { return new URL(m[1].replace(/&amp;/g, '&'), base).toString(); } catch { return ''; } })
    .filter((u) => u.startsWith('https://'));
  const score = (u: string) => { const d = u.match(/(20\d\d)[-_]?(\d\d)?/g)?.map((x) => Number(x.replace(/\D/g, '').padEnd(6, '0'))) ?? [0]; return Math.max(...d) + (/tccp|credit-card-plans|card_plans/i.test(u) ? 1e7 : 0); };
  return links.sort((a, b) => score(b) - score(a))[0];
}

/** Small RFC 4180 CSV parser (quotes, escaped quotes, CRLF). */
export function parseCsv(s: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cell = ''; let q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
    if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

export interface TccpRow { institution: string; product: string; annualFee?: number }
export function readTccp(csv: string): { rows: TccpRow[]; columns: Record<string, string | undefined> } {
  const [head, ...body] = parseCsv(csv);
  if (!head) return { rows: [], columns: {} };
  const find = (re: RegExp, not?: RegExp) => head.findIndex((h) => re.test(h) && !(not && not.test(h)));
  const iInst = find(/institution|issuer|bank name/i);
  const iProd = find(/product name|plan name|card name|^product$/i);
  const iFee = find(/annual fee/i, /waiv|intro|has|y\/n|yes|first|minimum|max|indicator|flag|\?/i);
  const columns = { institution: head[iInst], product: head[iProd], annualFee: head[iFee] };
  if (iInst < 0 || iProd < 0) return { rows: [], columns };
  const rows = body.map((r) => {
    const fee = iFee >= 0 ? r[iFee]?.replace(/[$,\s]/g, '') : undefined;
    const n = fee === undefined || fee === '' ? undefined : /^(?:none|no|n\/a)$/i.test(fee) ? 0 : Number(fee);
    return { institution: (r[iInst] ?? '').trim(), product: (r[iProd] ?? '').trim(), annualFee: n !== undefined && Number.isFinite(n) && n >= 0 && n <= 5000 ? n : undefined };
  }).filter((r) => r.institution && r.product);
  return { rows, columns };
}

const ISSUER_KEYS: Record<string, RegExp> = {
  'American Express': /american express/i, Chase: /jpmorgan|chase/i, Citi: /citibank|citi/i, 'Capital One': /capital one/i, Discover: /discover/i,
  'Wells Fargo': /wells fargo/i, 'Bank of America': /bank of america/i, 'U.S. Bank': /u\.?s\.? bank/i, Barclays: /barclays/i, Synchrony: /synchrony/i,
  'Navy Federal Credit Union': /navy federal/i, 'PenFed Credit Union': /pentagon federal|penfed/i, USAA: /usaa/i, PNC: /pnc/i,
};
const issuerRe = (issuer: string) => ISSUER_KEYS[issuer] ?? new RegExp(issuer.split(/[ (]/)[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

/** Best TCCP row for a card (same issuer, product-name Dice ≥ 0.8). */
export function matchCard(card: Card, aliases: string[], rows: TccpRow[]): { row: TccpRow; score: number } | undefined {
  const re = issuerRe(card.issuer); let best: { row: TccpRow; score: number } | undefined;
  const names = [card.name, ...aliases].map((n) => nameTokens(n, card.issuer));
  for (const r of rows) {
    if (!re.test(r.institution)) continue;
    const t = nameTokens(r.product, card.issuer);
    const s = Math.max(...names.map((n) => dice(n, t)));
    if (s >= 0.8 && (!best || s > best.score)) best = { row: r, score: s };
  }
  return best;
}

export function cfpbCandidates(card: Card, aliases: string[], rows: TccpRow[], csvUrl: string): Candidate[] {
  const m = matchCard(card, aliases, rows);
  if (!m || m.row.annualFee === undefined) return [];
  return [{ field: 'annualFeeUsd', value: m.row.annualFee, strategy: 'cfpb', url: csvUrl, own: true,
    snippet: `CFPB TCCP survey: ${m.row.institution} / ${m.row.product}: annual fee ${m.row.annualFee} (name match ${m.score.toFixed(2)}; survey data lags up to 6 months)` }];
}

/** TCCP products of the catalog's issuers that match no catalog card (for the summary, not proposals). */
export function unmatchedProducts(cards: Card[], aliases: Record<string, string[]>, rows: TccpRow[]): string[] {
  const issuers = [...new Set(cards.map((c) => c.issuer))].filter((i) => ISSUER_KEYS[i]);
  const out: string[] = [];
  for (const r of rows) {
    const iss = issuers.find((i) => ISSUER_KEYS[i].test(r.institution)); if (!iss) continue;
    const t = nameTokens(r.product, iss);
    const hit = cards.some((c) => [c.name, ...(aliases[c.id] ?? [])].some((n) => dice(nameTokens(n, c.issuer), t) >= 0.6));
    if (!hit) out.push(`${iss}: ${r.product}`);
  }
  return [...new Set(out)];
}
