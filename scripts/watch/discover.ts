/* New-card discovery: read issuer listing pages (issuers.json), collect card name + URL, fuzzy-match against the
   catalog (names, aliases, known URLs). Unknown cards become low-confidence "new card" proposals (path []) with a
   minimal draft the owner completes in the app. */
import type { Card } from '../../src/lib/schema';
import { htmlToText } from '../lib/html';
import type { Proposal } from './score';
import { extractBlobs } from './strategies';
import { cleanText, truncate } from './text';

export interface IssuerCfg {
  id: string; name: string; idPrefix: string; listingUrls: string[]; cardUrlPattern: string;
  daily?: boolean; render?: boolean; verified?: string; skipSlugs?: string[];
}
export interface IssuersFile { cfpb?: { surveyPageUrl?: string; csvUrl?: string; maxBytes?: number }; issuers: IssuerCfg[] }
export interface Listed { name: string; url: string }

const GENERIC = /^(?:learn more|apply now|apply|see details|details|compare|view (?:card )?details|see rates (?:&|and) fees|rates (?:&|and) fees|pricing (?:&|and) terms|terms|offer details|more|see more|select|check (?:if|offers)|get started|view all|see all|card details|explore|read more|\d+)$/i;
const slugName = (url: string) => decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).pop() ?? '').replace(/\.html?$/, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const tidy = (s: string) => cleanText(s).replace(/\s+/g, ' ')
  .replace(/[,.(]?\s*\bopens?\b[^.]*\b(?:window|tab|page|overlay)\b\)?\.?/gi, ' ').replace(/\s+(?:product )?page$/i, '').trim().replace(/^(?:apply (?:now )?for|learn more about|the)\s+/i, '').trim();

/** Menu links and category counters ("Chase for Business (5)", "Travel cards", "All credit cards"), not one card. */
export const notACard = (name: string) => /\(\d+\)\s*$|^(?:all|our|see|view|browse|compare|explore|find)\b|\bcards$|\bfor business$/i.test(name.trim()) || !nameTokens(name).length;

/** Card links on a listing page: anchors (text, aria-label, title) and JSON-LD/embedded lists ({name, url}). */
export function parseListing(html: string, baseUrl: string, issuer: IssuerCfg): Listed[] {
  const re = new RegExp(issuer.cardUrlPattern);
  const skip = new Set(issuer.skipSlugs ?? []);
  const names = new Map<string, string[]>();
  const add = (href: string, name: string) => {
    let abs: string;
    try { const u = new URL(href.replace(/&amp;/g, '&'), baseUrl); u.hash = ''; u.search = ''; abs = u.toString(); } catch { return; }
    if (!re.test(abs)) return;
    const last = new URL(abs).pathname.split('/').filter(Boolean).pop() ?? '';
    if (skip.has(last.replace(/\.html?$/, ''))) return;
    const n = tidy(name);
    names.set(abs, [...(names.get(abs) ?? []), ...(n && n.length >= 3 && n.length <= 90 && !GENERIC.test(n) ? [n] : [])]);
  };
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const href = m[1].match(/\shref=(?:"([^"]*)"|'([^']*)')/i); if (!href) continue;
    const label = m[1].match(/\s(?:aria-label|title|data-card-name|data-product-name)=(?:"([^"]*)"|'([^']*)')/i);
    const text = htmlToText(m[2]).split('\n').map((s) => s.trim()).filter(Boolean);
    add(href[1] ?? href[2], label ? htmlToText(label[1] ?? label[2] ?? '') : (text.find((t) => /card|visa|mastercard|cash|rewards|miles|points/i.test(t)) ?? text[0] ?? ''));
  }
  const walk = (v: unknown, depth = 0): void => {
    if (!v || typeof v !== 'object' || depth > 30) return;
    if (Array.isArray(v)) { v.forEach((x) => walk(x, depth + 1)); return; }
    const o = v as Record<string, unknown>;
    const url = [o.url, o.href, o.link, (o.item as any)?.url, o['@id']].find((x) => typeof x === 'string') as string | undefined;
    const name = [o.name, o.cardName, o.productName, o.title, (o.item as any)?.name].find((x) => typeof x === 'string') as string | undefined;
    if (url && name) add(url, name);
    Object.values(o).forEach((x) => walk(x, depth + 1));
  };
  for (const b of extractBlobs(html)) if (b.source !== 'data-attr') walk(b.value);
  const out: Listed[] = [];
  for (const [url, ns] of names) {
    // Prefer the most frequent label, then one that says "card", then the longest; fall back to the URL slug.
    const count = new Map<string, number>(); ns.forEach((n) => count.set(n, (count.get(n) ?? 0) + 1));
    const best = [...count.entries()].sort((a, b) => b[1] - a[1] || Number(/card/i.test(b[0])) - Number(/card/i.test(a[0])) || b[0].length - a[0].length)[0]?.[0];
    out.push({ url, name: best ?? slugName(url) });
  }
  return out;
}

// ---------------------------------------------------------------- fuzzy matching
const STOP = new Set(['the', 'card', 'credit', 'from', 'by', 'visa', 'signature', 'infinite', 'mastercard', 'world', 'elite', 'american', 'express', 'amex', 'r', 'tm', 'sm', 'a', 'an', 'of', 'and', 'with', 'bank', 'us', 'u', 's', 'n', 'na']);
export function nameTokens(name: string, issuer = ''): string[] {
  const issuerToks = new Set(issuer.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
  return cleanText(name).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').split(' ')
    .filter((t) => t && !STOP.has(t) && !issuerToks.has(t));
}
export function dice(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const sb = new Set(b); const inter = new Set(a.filter((x) => sb.has(x))).size;
  return (2 * inter) / (new Set(a).size + sb.size);
}
const normUrl = (u: string) => { try { const x = new URL(u); return `${x.host}${x.pathname}`.replace(/\/+$/, '').toLowerCase(); } catch { return u; } };

export interface CatalogEntry { id: string; issuer: string; names: string[]; urls: string[] }
export interface MatchResult { listed: Listed; status: 'known' | 'possible' | 'new'; cardId?: string; score: number }

export function matchListed(listed: Listed, issuer: IssuerCfg, catalog: CatalogEntry[]): MatchResult {
  const u = normUrl(listed.url);
  const byUrl = catalog.find((c) => c.urls.some((x) => normUrl(x) === u));
  if (byUrl) return { listed, status: 'known', cardId: byUrl.id, score: 1 };
  const toks = nameTokens(listed.name, issuer.name);
  const slugToks = nameTokens(slugName(listed.url), issuer.name);
  let best = { id: '', score: 0 };
  for (const c of catalog) {
    const sameIssuer = c.issuer.toLowerCase().includes(issuer.name.toLowerCase().split(' ')[0]) || issuer.name.toLowerCase().includes(c.issuer.toLowerCase().split(' ')[0]);
    for (const n of c.names) {
      const ct = nameTokens(n, c.issuer);
      const s = Math.max(dice(toks, ct), 0.9 * dice(slugToks, ct)) * (sameIssuer ? 1 : 0.85);
      if (s > best.score) best = { id: c.id, score: s };
    }
  }
  if (best.score >= 0.8) return { listed, status: 'known', cardId: best.id, score: best.score };
  if (best.score >= 0.6) return { listed, status: 'possible', cardId: best.id, score: best.score };
  return { listed, status: notACard(listed.name) ? 'possible' : 'new', cardId: best.id || undefined, score: best.score };
}

export function slugId(prefix: string, name: string, issuerName: string): string {
  const body = nameTokens(name, issuerName).join('-');
  return `${prefix}-${body || 'card'}`.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 80).replace(/-$/, '');
}

/** Minimal draft for a card we have never seen. Unknown numbers are placeholders the owner must fill in. */
export function draftCard(l: Listed, issuer: IssuerCfg, today: string): Record<string, unknown> {
  const n = l.name.toLowerCase();
  const network = issuer.id === 'amex' ? 'amex' : issuer.id === 'discover' ? 'discover' : /mastercard/.test(n) ? 'mastercard' : /visa/.test(n) ? 'visa' : 'visa';
  const rewardType = /miles|skymiles|aadvantage|mileageplus|airline/.test(n) ? 'miles' : /cash/.test(n) ? 'cashback' : 'points';
  return {
    id: slugId(issuer.idPrefix, l.name, issuer.name), name: l.name, issuer: issuer.name, network,
    annualFeeUsd: 0, currency: rewardType === 'cashback' ? 'Cash Back' : 'Points', currencyId: rewardType === 'cashback' ? 'cash' : 'unknown',
    rewardType, status: 'open', tags: /business/.test(n) ? ['business'] : [], foreignTxFeePct: 0, rotatingSchedule: [], applicationRules: [],
    firstYearAnnualFeeWaived: false, pointValueCents: 1, baseEarn: 1, earn: [], benefits: [],
    sources: [{ url: l.url, title: `${issuer.name} card page` }], lastVerified: today, confidence: 'from-training-needs-check',
  };
}

export function newCardProposal(m: MatchResult, issuer: IssuerCfg, listingUrl: string, today: string): Proposal {
  const draft = draftCard(m.listed, issuer, today);
  const network = draft.network === 'visa' && !/visa/i.test(m.listed.name) && issuer.id !== 'amex' && issuer.id !== 'discover' ? ' Network is a GUESS (visa).' : '';
  return {
    kind: 'card', itemId: draft.id as string, path: [], currentValue: null, proposedValue: draft, confidence: 'low',
    sourceUrl: m.listed.url.startsWith('https://') ? m.listed.url : listingUrl,
    evidence: truncate(`New card on ${issuer.name}'s listing page ${listingUrl}: "${m.listed.name}" -> ${m.listed.url}. ` +
      `Closest catalog card scored ${m.score.toFixed(2)} (below 0.6). Draft only: annual fee, earn rates, benefits, currency and point value are placeholders.${network}`, 2000),
  };
}
