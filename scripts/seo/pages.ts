// Builds the static, search-friendly HTML pages (pure: data in, pages out). See docs/seo.md.
// Copy follows docs/UX-SPEC.md: plain words, dollars per $100, no banned jargon.
import type { Card, Category, CategoryId, Currency, Merchant } from '../../src/lib/schema';
import { rateFor, rankCards, type RateInfo, type ValuationCtx } from '../../src/lib/earn';
import {
  dollarsPer100, howOften, issuerShort, money100, moneyTitle, per100, plainify, portalLine,
  rankForStore, shortName, storeWarnings, tileFor, verdict, CATEGORY_TILES,
} from '../../src/lib/plain';
import { annualValue } from '../../src/lib/periods';
import { usd } from '../../src/lib/format';
import { prettyDate, type YMD } from '../../src/lib/dates';
import { BRANDS } from '../../src/lib/brands';
import { guidePages } from './guides';
import { esc, html, jsonLd, raw, relRoot, uniqueSlugs, type Raw } from './html';

export interface SeoData {
  cards: Card[]; categories: Category[]; merchants: Merchant[]; currencies: Currency[];
  meta: { generatedAt: string };
  /** Names from scripts/catalog/curated.json (hand-checked stores). */
  curatedNames: string[];
}
export interface SeoOptions {
  siteUrl: string;          // absolute, no trailing slash, e.g. https://perkpilot.app
  today: YMD;               // the date used for bonuses that change every 3 months
  storeLimit: number;       // max store pages (curated stores are always included)
}
export interface Page { path: string /* e.g. "cards/amex-gold/index.html" */; html: string }

export const MAX_PAGES = 2000;
export const DEFAULT_STORE_LIMIT = 800;
export const TOP_CATEGORY = 15;
export const TOP_STORE = 10;
/** Store categories worth a page even without hand-written notes (people ask "which card for <store>?" most here). */
export const STORE_CATEGORIES: CategoryId[] = ['groceries', 'wholesale-clubs', 'drugstore', 'gas', 'dining'];

// ---------- words ----------
/** Data text -> plain words (plainify + the extra jargon the kid test bans). */
export function say(text: string, card?: Pick<Card, 'rewardType'>): string {
  let s = plainify(text);
  s = s.replace(/\b(\d+(?:\.\d+)?)x\b/gi, (_, n) => card?.rewardType === 'cashback' ? `${n}% back` : `${n} ${card?.rewardType === 'miles' ? 'miles' : 'points'} per $1`)
    .replace(/\bmonthly\b/gi, m => m[0] === 'M' ? 'Every-month' : 'every-month')
    .replace(/\bannually\b/gi, 'once a year')
    .replace(/\brotating\b/gi, m => m[0] === 'R' ? 'Changing' : 'changing')
    .replace(/\bstatement credits?\b/gi, 'money back on your bill')
    .replace(/\bcredits?\b(?! cards?| unions?)/gi, m => m[0] === 'C' ? 'Money' : 'money')
    .replace(/\b(benefits?|perks?)\b/gi, m => m[0] === m[0].toUpperCase() ? 'Extras' : 'extras')
    .replace(/\b(mobile|digital) wallets?\b/gi, 'tap-to-pay on your phone')
    .replace(/\bopen date\b/gi, 'the month you got the card')
    .replace(/\bmembership rewards\b/gi, 'Amex points').replace(/\bultimate rewards\b/gi, 'Chase points')
    .replace(/\btransfer partners?\b/gi, 'airline and hotel programs')
    .replace(/\bearn rate\b/gi, 'money back');
  return s;
}
const words = (id: CategoryId, categories: Category[]) => tileFor(id)?.words ?? (categories.find(c => c.id === id)?.label ?? id).toLowerCase();
const label = (id: CategoryId, categories: Category[]) => tileFor(id)?.label ?? categories.find(c => c.id === id)?.label ?? id;
const CAP_WORD = { monthly: 'a month', quarterly: 'every 3 months', annual: 'a year' } as const;
const capLine = (r: RateInfo) => r.cap && r.cap.amountUsd < 100000
  ? `Only for the first ${usd(r.cap.amountUsd)} you spend ${CAP_WORD[r.cap.period]}; after that about ${money100(r.afterCapCents ?? 0)} for every $100.` : null;
const per = (r: RateInfo) => `about ${money100(per100(r))} back for every $100`;
const fee = (c: Card) => c.annualFeeUsd ? `${usd(c.annualFeeUsd)} a year` : 'No yearly fee';
const ymd = (iso: string) => iso.slice(0, 10);
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'source'; } };
const safeUrl = (u: string) => /^https?:\/\//i.test(u) ? u : '#';
/** Short note for a ranked row: cap, portal-only rate, "turn it on first". Never changes the ranking. */
function rowNotes(r: RateInfo): string[] {
  const out: string[] = [];
  if (r.source === 'rotating') out.push(`Bonus that changes every 3 months; turn it on first in your ${issuerShort(r.card.issuer)} app.`);
  const c = capLine(r); if (c) out.push(c);
  const p = portalLine(r); if (p) out.push(p);
  if (r.card.status !== 'open') out.push('Not open to new people right now.');
  return out;
}

// ---------- layout ----------
const CSS = `:root{--ink:#0F172A;--brand:#1D4ED8;--bg:#F6F6F4;--line:#E3E3DF;--muted:#596273;--soft:#F1F1EE;--warn:#FDF1DC}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;background:var(--bg);color:var(--ink);font:18px/1.5 "Figtree",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:var(--brand);text-decoration:underline}a:focus-visible{outline:3px solid #2563EB;outline-offset:2px}
header,main,footer{max-width:52rem;margin:0 auto;padding:0 1rem}header{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding-top:1rem;padding-bottom:.5rem}
.logo{font-weight:700;font-size:1.3rem;letter-spacing:-.02em;text-decoration:none;color:var(--ink)}.tag{display:block;font-size:.85rem;font-weight:500;letter-spacing:0;color:var(--muted)}
nav.crumbs ol{list-style:none;padding:0;margin:.5rem 0;display:flex;flex-wrap:wrap;gap:.25rem;font-size:.95rem;color:var(--muted)}nav.crumbs li+li:before{content:"›";margin-right:.25rem}
h1{font-size:1.75rem;line-height:1.2;margin:.5rem 0}h2{font-size:1.3rem;margin:2rem 0 .5rem}.lead{font-size:1.1rem;color:var(--muted)}
.box{background:#fff;border:1px solid var(--line);border-radius:12px;padding:1rem;margin:1rem 0}.note{background:var(--warn);border-color:#E8C98A}
.cta{display:inline-block;background:#2563EB;color:#fff;font-weight:600;font-size:1.1rem;padding:.9rem 1.4rem;border-radius:10px;text-decoration:none;min-height:48px;margin:1rem 0}.cta:hover{background:#1D4ED8}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden}th,td{text-align:left;padding:.6rem;border-bottom:1px solid var(--line);vertical-align:top}th{background:var(--soft);font-size:.95rem}
td.num{white-space:nowrap;font-weight:700}.small{font-size:.9rem;color:var(--muted)}ul.plain{padding-left:1.2rem}ul.cols{columns:16rem;padding-left:1.2rem}li{margin:.25rem 0}
details summary{cursor:pointer;color:var(--brand);font-weight:600;min-height:44px;display:flex;align-items:center}
footer{margin-top:3rem;padding-bottom:2rem;border-top:1px solid var(--line);font-size:.95rem;color:var(--muted)}footer a{margin-right:1rem;display:inline-block;padding:.4rem 0}
@media (max-width:40rem){th.opt,td.opt{display:none}h1{font-size:1.5rem}}
@media (prefers-color-scheme:dark){:root{--ink:#F4F4F5;--brand:#7DB4FB;--bg:#0B0B0C;--line:#2A2A2D;--muted:#A1A1AA;--soft:#1D1D1F;--warn:#2B2110}.box,table{background:#141414}.note{border-color:#5C4A12}.cta{background:#60A5FA;color:#0B0B0C}.cta:hover{background:#7DB4FB}a:focus-visible{outline-color:#60A5FA}}`;

export interface Crumb { name: string; path: string /* site-relative dir, "" = app home */ }
export interface LayoutIn { dir: string; title: string; description: string; h1: string; lead: string; crumbs: Crumb[]; body: Raw; ld?: object[] }

export function layout(o: SeoOptions, x: LayoutIn): string {
  const root = relRoot(x.dir);
  const canonical = `${o.siteUrl}/${x.dir}`;
  const crumbs = [{ name: 'PerkPilot', path: '' }, ...x.crumbs];
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebPage', name: x.title, description: x.description, url: canonical, inLanguage: 'en-US', isPartOf: { '@type': 'WebSite', name: 'PerkPilot', url: `${o.siteUrl}/` } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: `${o.siteUrl}/${c.path}` })) },
    ...(x.ld ?? []),
  ];
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(x.title)}</title>
<meta name="description" content="${esc(x.description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta name="robots" content="index, follow">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="PerkPilot">
<meta property="og:title" content="${esc(x.title)}">
<meta property="og:description" content="${esc(x.description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(o.siteUrl)}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(x.title)}">
<meta name="twitter:description" content="${esc(x.description)}">
<meta name="twitter:image" content="${esc(o.siteUrl)}/og-image.png">
${ld.map(l => `<script type="application/ld+json">${jsonLd(l)}</script>`).join('\n')}
<style>${CSS}</style>
</head>
<body>
<header><a class="logo" href="${root}">PerkPilot<span class="tag">Make every swipe count.</span></a><a href="${root}">Open the app</a></header>
<main id="main">
<nav class="crumbs" aria-label="You are here"><ol>${crumbs.map((c, i) => i === crumbs.length - 1 ? `<li aria-current="page">${esc(c.name)}</li>` : `<li><a href="${root}${esc(c.path)}">${esc(c.name)}</a></li>`).join('')}</ol></nav>
<h1>${esc(x.h1)}</h1>
<p class="lead">${esc(x.lead)}</p>
${x.body.html}
</main>
<footer>
<p><a href="${root}cards/">All cards</a><a href="${root}best-card-for/">Best card for…</a><a href="${root}stores/">Stores</a><a href="${root}guides/">Guides</a><a href="${root}#/about">About PerkPilot</a><a href="${root}#/disclaimer">The small print</a></p>
<p>PerkPilot is free and is not paid by any bank. Card details change often and can be wrong — always check with the bank before you apply. This is not financial advice.</p>
</footer>
</body>
</html>
`;
}

export const disclaimer = (gen: string) => html`<div class="box note" role="note"><p><strong>Please check before you apply.</strong> We look at public information from the banks. Offers, fees and rewards change often, so this page may be out of date (our information was last updated on ${prettyDate(ymd(gen))}). “About $X back for every $100” counts points at our usual value; what they are really worth depends on how you use them.</p></div>`;

// ---------- card pages ----------
const ALL_CATS = (cats: Category[]): CategoryId[] => {
  const order = [...CATEGORY_TILES.map(t => t.id), 'travel', 'entertainment'] as CategoryId[];
  return [...order.filter(id => cats.some(c => c.id === id)), ...cats.map(c => c.id).filter(id => !order.includes(id))];
};

export function cardPage(card: Card, d: SeoData, o: SeoOptions, ctx: ValuationCtx): Page {
  const dir = `cards/${card.id}/`;
  const root = relRoot(dir);
  const name = shortName(card);
  const rates = ALL_CATS(d.categories).map(id => ({ id, r: rateFor(card, id, o.today, ctx), dollars: dollarsPer100(card, id, o.today, ctx) }));
  const base = card.baseEarn * (rates[0]?.r.cpp ?? 1);
  const best = rates.filter(x => x.r.source !== 'base' && x.r.centsPerDollar > base).sort((a, b) => b.dollars - a.dollars);
  const shown = [...rates].sort((a, b) => b.dollars - a.dollars);
  const freeYear = Math.round(card.benefits.reduce((s, b) => s + annualValue(b), 0));
  const v = verdict(card);
  const bestWords = best.slice(0, 3).map(x => words(x.id, d.categories));
  // Hotel, airline and store cards: their own brand comes first ("at Hilton hotels"), it is why people have the card.
  const cpp = rates[0]?.r.cpp ?? card.pointValueCents;
  const brandRows = card.earn.filter(e => e.brand && !e.rotating).sort((a, b) => b.multiplier - a.multiplier).map(e => ({ b: BRANDS[e.brand!], dollars: Math.round(e.multiplier * cpp * 100) / 100 }));
  const topBrand = brandRows.find(x => x.dollars > (best[0]?.dollars ?? 0));
  const bestFor = topBrand ? `It gives the most back ${topBrand.b.where}: about ${money100(topBrand.dollars)} for every $100.` : bestWords.length ? `It gives the most back on ${bestWords.join(', ').replace(/, ([^,]*)$/, ' and $1')}.` : `It gives about ${money100(rates[0]?.dollars ?? 0)} back for every $100 on everything.`;
  const title = `${card.name}: free money, rewards & which purchases it's best for | PerkPilot`;
  const description = `${name}: ${fee(card).toLowerCase()}. ${bestFor}${freeYear ? ` Up to ${usd(freeYear)} a year of free money.` : ''} See about how much you get back for every $100.`;
  const bonus = card.signupBonus;
  const unit = (n: number, u: string) => u === 'usd' ? usd(n) : `${n.toLocaleString('en-US')} ${u}`;
  const body = html`
<a class="cta" href="${root}#/card/${encodeURIComponent(card.id)}">Open ${name} in PerkPilot →</a>
<div class="box"><ul class="plain">
<li><strong>Yearly fee:</strong> ${fee(card)}${card.firstYearAnnualFeeWaived ? ' (no fee the first year)' : ''}</li>
<li><strong>Bank:</strong> ${card.issuer} · <strong>Card type:</strong> ${card.network === 'amex' ? 'American Express' : card.network[0].toUpperCase() + card.network.slice(1)}</li>
<li><strong>Fee on purchases outside the US:</strong> ${card.foreignTxFeePct ? `${card.foreignTxFeePct}%` : 'none'}</li>
${card.status !== 'open' ? html`<li><strong>Not open to new people right now.</strong></li>` : ''}
</ul></div>
<h2>Is this card worth it?</h2>
<p><strong>${v.headline}</strong> ${v.detail}</p>
<h2>How much you get back</h2>
<p>${bestFor} Here is about how much you get back for every $100 you spend, by what you buy:</p>
<table><thead><tr><th scope="col">What you buy</th><th scope="col">Back for every $100</th><th scope="col" class="opt">Good to know</th></tr></thead><tbody>
${brandRows.map(x => html`<tr><td>${x.b.label}</td><td class="num">about ${money100(x.dollars)}</td><td class="opt small">Only ${x.b.where}.</td></tr>`)}
${shown.map(x => {
  const notes = [...rowNotes(x.r).filter(n => !/^Not open/.test(n)), ...(x.r.source === 'earn' && x.r.note && !x.r.portal ? [`Counts at: ${say(x.r.note, card)}.`] : [])];
  return html`<tr><td>${label(x.id, d.categories)}</td><td class="num">about ${money100(x.dollars)}</td><td class="opt small">${notes.join(' ')}</td></tr>`;
})}
</tbody></table>
${card.rewardType !== 'cashback' ? html`<p class="small">This card gives ${card.rewardType}. We count each one as worth about ${rates[0]?.r.cpp ?? card.pointValueCents}¢.</p>` : ''}
<h2>Free money</h2>
${card.benefits.length ? html`<p>This card gives you free money for certain things${freeYear ? ` — up to about ${usd(freeYear)} a year if you use all of it` : ''}. If you don’t use it in time, it disappears.</p>
<ul class="plain">${card.benefits.map(b => html`<li><strong>${moneyTitle(b)}</strong> — ${howOften(b.period, b.resetBasis)}${b.enrollmentRequired ? ' (needs a quick sign-up first)' : ''}. ${say(b.description, card)}${b.howToUse ? html` <span class="small">How: ${say(b.howToUse, card)}</span>` : ''}</li>`)}</ul>`
  : html`<p>This card doesn’t give free money for specific things. You just get money back when you shop.</p>`}
${bonus ? html`<h2>Welcome bonus</h2>
<p>Recently: ${unit(bonus.amount, bonus.unit)} after you spend ${usd(bonus.spendUsd)} in the first ${bonus.months} months${bonus.estValueUsd && bonus.unit !== 'usd' ? ` (worth about ${usd(bonus.estValueUsd)} by our count)` : ''}. Welcome offers change often and may be different for you — check the bank’s page.${bonus.note ? ` ${say(bonus.note, card)}` : ''}</p>` : ''}
${card.applicationRules.length ? html`<h2>Good to know before you apply</h2><ul class="plain">${card.applicationRules.map(r => html`<li>${say(r, card)}</li>`)}</ul>` : ''}
<h2>How fresh is this?</h2>
<p>${card.confidence === 'verified' ? `Information checked on ${prettyDate(card.lastVerified)}.` : `We haven’t double-checked this card yet — check with your bank. (Last looked at on ${prettyDate(card.lastVerified)}.)`}</p>
<p>Where this comes from:</p>
<ul class="plain">${card.sources.map(s => html`<li><a href="${safeUrl(s.url)}" rel="nofollow noopener">${s.title ? say(s.title, card) : host(s.url)}</a> <span class="small">(${host(s.url)})</span></li>`)}</ul>
${disclaimer(d.meta.generatedAt)}
<p>Want to know which of <em>your</em> cards to use, and get reminders before free money runs out?</p>
<a class="cta" href="${root}#/card/${encodeURIComponent(card.id)}">Open ${name} in PerkPilot →</a>
<p><a href="${root}cards/">See all cards</a> · ${best.slice(0, 3).map((x, i) => html`${i ? ' · ' : ''}<a href="${root}best-card-for/${x.id}/">Best card for ${words(x.id, d.categories)}</a>`)}</p>`;
  const canonical = `${o.siteUrl}/${dir}`;
  const ld: object[] = [{
    '@context': 'https://schema.org', '@type': 'CreditCard', name: card.name, url: canonical,
    provider: { '@type': 'Organization', name: card.issuer },
    feesAndCommissionsSpecification: card.annualFeeUsd ? `Yearly fee: ${usd(card.annualFeeUsd)}` : 'No yearly fee',
  }];
  return { path: `${dir}index.html`, html: layout(o, { dir, title, description, h1: card.name, lead: `A plain-words summary of the ${name}: what it costs, what you get back, and the free money it gives.`, crumbs: [{ name: 'Cards', path: 'cards/' }, { name, path: dir }], body, ld }) };
}

// ---------- category pages ----------
/** All catalog cards ranked for a category by normal (non-portal) $ per $100. */
export function rankCategory(cards: Card[], id: CategoryId, today: YMD, ctx: ValuationCtx): RateInfo[] {
  return rankCards(cards, id, today, ctx);
}

function rankTable(rows: RateInfo[], root: string, firstCol = 'Card'): Raw {
  return html`<table><thead><tr><th scope="col">#</th><th scope="col">${firstCol}</th><th scope="col">Back for every $100</th><th scope="col" class="opt">Yearly fee</th></tr></thead><tbody>
${rows.map((r, i) => html`<tr><td>${i + 1}</td><td><a href="${root}cards/${r.card.id}/">${shortName(r.card)}</a>${rowNotes(r).length ? html`<br><span class="small">${rowNotes(r).join(' ')}</span>` : ''}</td><td class="num">about ${money100(per100(r))}</td><td class="opt">${r.card.annualFeeUsd ? usd(r.card.annualFeeUsd) : 'None'}</td></tr>`)}
</tbody></table>`;
}

export function categoryPage(id: CategoryId, d: SeoData, o: SeoOptions, ctx: ValuationCtx): Page {
  const dir = `best-card-for/${id}/`;
  const root = relRoot(dir);
  const w = words(id, d.categories);
  const rows = rankCategory(d.cards, id, o.today, ctx).slice(0, TOP_CATEGORY);
  const hint = d.categories.find(c => c.id === id)?.hint;
  const top = rows[0];
  const title = `Best credit card for ${w}: top ${rows.length} cards ranked by money back | PerkPilot`;
  const description = top ? `Which credit card gives the most back on ${w}? Right now the ${shortName(top.card)} gives ${per(top)}. See the top ${rows.length} cards, in plain words.` : `Which credit card gives the most back on ${w}?`;
  const body = html`
${hint ? html`<p><strong>What counts:</strong> ${say(hint)}</p>` : ''}
<p>We compared all ${d.cards.length} cards we know about. Here are the top ${rows.length} for ${w}, by about how much you get back for every $100 when you pay normally (special rates for booking through a bank’s travel website are shown as an extra note, not used for the ranking).</p>
${rankTable(rows, root)}
<p class="small">Ranking as of ${prettyDate(o.today)}. Some bonuses change every 3 months.</p>
${disclaimer(d.meta.generatedAt)}
<p>PerkPilot tells you which of <em>your</em> cards to use for ${w} — free, no sign-up, your info stays on your phone.</p>
<a class="cta" href="${root}#/which-card/${id}">Which of my cards is best for ${w}? →</a>
<p><a href="${root}best-card-for/">Best card for other things</a></p>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: `Best credit cards for ${w}`, itemListOrder: 'https://schema.org/ItemListOrderDescending', numberOfItems: rows.length,
    itemListElement: rows.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.card.name, url: `${o.siteUrl}/cards/${r.card.id}/` })) }];
  return { path: `${dir}index.html`, html: layout(o, { dir, title, description, h1: `Best credit card for ${w}`, lead: `Which credit card gives you the most money back on ${w}? Here are the top cards, in plain words.`, crumbs: [{ name: 'Best card for…', path: 'best-card-for/' }, { name: label(id, d.categories), path: dir }], body, ld }) };
}

// ---------- store pages ----------
/** Which stores get a page: curated first, then stores with notes, then everyday categories (STORE_CATEGORIES); within a tier,
 *  brands with more known names (aliases, a stand-in for how well-known they are) first. Capped at `limit`; curated always kept. */
export function selectStores(d: Pick<SeoData, 'merchants' | 'curatedNames'>, limit: number): Merchant[] {
  const curated = new Set(d.curatedNames.map(n => n.toLowerCase()));
  const tier = (m: Merchant) => curated.has(m.name.toLowerCase()) ? 0 : m.note || m.overrides.length ? 1 : STORE_CATEGORIES.includes(m.category) ? 2 : 9;
  const sorted = d.merchants.map(m => ({ m, t: tier(m) })).filter(x => x.t < 9)
    .sort((a, b) => a.t - b.t || b.m.aliases.length - a.m.aliases.length || a.m.name.localeCompare(b.m.name));
  const keep = sorted.filter((x, i) => x.t === 0 || i < limit).map(x => x.m);
  return keep.sort((a, b) => a.name.localeCompare(b.name));
}

export function storePage(m: Merchant, slug: string, d: SeoData, o: SeoOptions, ctx: ValuationCtx): Page {
  const dir = `stores/${slug}/`;
  const root = relRoot(dir);
  const w = words(m.category, d.categories);
  const rows = rankForStore(d.cards, m, o.today, ctx).slice(0, TOP_STORE);
  const top = rows[0];
  const hint = d.categories.find(c => c.id === m.category)?.hint;
  const caveats = [...new Set([
    ...storeWarnings(m, { network: 'visa', name: '' }).filter(s => !/this one is a Visa/.test(s)),
    ...(/costco/i.test(m.name) && !/gas/i.test(m.name) ? ['Costco stores only take Visa cards (Costco.com takes more).'] : []),
    ...m.overrides.map(ov => { const c = d.cards.find(x => x.id === ov.cardId); return c ? `${shortName(c)}: ${say(ov.note ?? `counts as ${words(ov.category, d.categories)}`, c)}.` : ''; }),
  ].filter(Boolean).map(s => say(s).replace(/\.\.$/, '.')))];
  const title = `Best credit card for ${m.name}: which card gives the most back | PerkPilot`;
  const description = `At ${m.name}, purchases usually count as ${w}.${top ? ` The ${shortName(top.card)} gives ${per(top)} there.` : ''} See the top ${rows.length} cards and what to watch out for.`;
  const body = html`
<p><strong>What it usually counts as:</strong> ${label(m.category, d.categories)}${hint ? html` — ${say(hint)}` : ''}</p>
${m.aliases.length ? html`<p class="small">Also known as: ${m.aliases.join(', ')}</p>` : ''}
${caveats.length ? html`<div class="box note" role="note"><p><strong>Watch out:</strong></p><ul class="plain">${caveats.map(c => html`<li>${c}</li>`)}</ul></div>` : ''}
<h2>Top ${rows.length} cards for ${m.name}</h2>
${rankTable(rows, root)}
<p class="small">Banks decide how a store counts, and it can differ by card or location. Ranking as of ${prettyDate(o.today)}.</p>
${disclaimer(d.meta.generatedAt)}
<a class="cta" href="${root}#/which-card/store/${encodeURIComponent(m.name)}">Which of my cards is best at ${m.name}? →</a>
<p><a href="${root}best-card-for/${m.category}/">Best card for ${w}</a> · <a href="${root}stores/">All stores</a></p>`;
  return { path: `${dir}index.html`, html: layout(o, { dir, title, description, h1: `Which credit card to use at ${m.name}`, lead: `Which credit card gives you the most money back at ${m.name}? Here’s the answer in plain words.`, crumbs: [{ name: 'Stores', path: 'stores/' }, { name: m.name, path: dir }], body }) };
}

// ---------- index pages ----------
function cardsIndex(d: SeoData, o: SeoOptions): Page {
  const dir = 'cards/'; const root = relRoot(dir);
  const byIssuer = new Map<string, Card[]>();
  for (const c of [...d.cards].sort((a, b) => a.name.localeCompare(b.name))) byIssuer.set(c.issuer, [...(byIssuer.get(c.issuer) ?? []), c]);
  const body = html`<a class="cta" href="${root}#/add">Add my cards in PerkPilot →</a>
${[...byIssuer.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([iss, cs]) => html`<h2>${iss}</h2><ul class="cols">${cs.map(c => html`<li><a href="${root}cards/${c.id}/">${c.name}</a> <span class="small">· ${fee(c).toLowerCase()}</span></li>`)}</ul>`)}`;
  return { path: `${dir}index.html`, html: layout(o, { dir, title: `All ${d.cards.length} credit cards: fees, free money and money back, in plain words | PerkPilot`, description: `Plain-words pages for ${d.cards.length} US credit cards: the yearly fee, about how much you get back for every $100, and the free money each card gives.`, h1: 'All credit cards', lead: 'Pick a card to see what it costs, what you get back, and the free money it gives.', crumbs: [{ name: 'Cards', path: dir }], body }) };
}
function categoriesIndex(d: SeoData, o: SeoOptions, ctx: ValuationCtx): Page {
  const dir = 'best-card-for/'; const root = relRoot(dir);
  const body = html`<ul class="plain">${ALL_CATS(d.categories).map(id => { const t = rankCategory(d.cards, id, o.today, ctx)[0]; return html`<li><a href="${root}best-card-for/${id}/">Best card for ${words(id, d.categories)}</a>${t ? html` <span class="small">— top pick: ${shortName(t.card)}, ${per(t)}</span>` : ''}</li>`; })}</ul>
<a class="cta" href="${root}#/which-card">Which of my cards should I use? →</a>`;
  return { path: `${dir}index.html`, html: layout(o, { dir, title: 'Best credit card for groceries, gas, restaurants and more | PerkPilot', description: 'Which credit card gives the most money back on groceries, gas, restaurants, flights, hotels and more? Plain-words rankings of every card we know.', h1: 'Best credit card for…', lead: 'Pick what you’re buying to see which cards give the most money back.', crumbs: [{ name: 'Best card for…', path: dir }], body }) };
}
function storesIndex(stores: { m: Merchant; slug: string }[], d: SeoData, o: SeoOptions): Page {
  const dir = 'stores/'; const root = relRoot(dir);
  const groups = new Map<CategoryId, { m: Merchant; slug: string }[]>();
  for (const s of stores) groups.set(s.m.category, [...(groups.get(s.m.category) ?? []), s]);
  const body = html`<a class="cta" href="${root}#/which-card">Search any store in PerkPilot →</a>
${ALL_CATS(d.categories).filter(id => groups.has(id)).map(id => html`<h2>${label(id, d.categories)}</h2><ul class="cols">${groups.get(id)!.map(s => html`<li><a href="${root}stores/${s.slug}/">${s.m.name}</a></li>`)}</ul>`)}`;
  return { path: `${dir}index.html`, html: layout(o, { dir, title: 'Which credit card to use at popular stores | PerkPilot', description: `Which credit card gives the most back at ${stores.length} popular stores, from supermarkets and gas stations to restaurants and pharmacies.`, h1: 'Which card to use at popular stores', lead: 'Pick a store to see what it usually counts as and which cards give the most back there.', crumbs: [{ name: 'Stores', path: dir }], body }) };
}

// ---------- sitemap / robots ----------
export function sitemap(urls: string[], lastmod: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `<url><loc>${esc(u)}</loc><lastmod>${esc(lastmod)}</lastmod></url>`).join('\n')}
</urlset>
`;
}
export const robots = (siteUrl: string) => `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`;

// ---------- everything ----------
export function defaultCtx(currencies: Currency[]): ValuationCtx {
  // Each card on its own (no pairing): a "cash back" card that earns bank points counts as plain cash back.
  return { currencies, valuation: 'default', mode: 'value', pairedCurrencies: [] };
}

export function buildSite(d: SeoData, o: SeoOptions): { pages: Page[]; sitemapXml: string; robotsTxt: string; storeSlugs: Map<string, string> } {
  const ctx = defaultCtx(d.currencies);
  const stores = selectStores(d, o.storeLimit);
  const storeSlugs = uniqueSlugs(stores.map(m => m.name));
  const storeList = stores.map(m => ({ m, slug: storeSlugs.get(m.name)! }));
  for (const c of d.cards) if (!/^[a-z0-9][a-z0-9-]*$/.test(c.id)) throw new Error(`Card id is not URL-safe: ${c.id}`);
  const pages: Page[] = [
    cardsIndex(d, o), categoriesIndex(d, o, ctx), storesIndex(storeList, d, o),
    ...d.cards.map(c => cardPage(c, d, o, ctx)),
    ...ALL_CATS(d.categories).map(id => categoryPage(id, d, o, ctx)),
    ...storeList.map(s => storePage(s.m, s.slug, d, o, ctx)),
    ...guidePages(d, o, ctx),
  ];
  if (pages.length >= MAX_PAGES) throw new Error(`Too many SEO pages (${pages.length}); lower SEO_STORE_LIMIT`);
  const urls = [`${o.siteUrl}/`, ...pages.map(p => `${o.siteUrl}/${p.path.replace(/index\.html$/, '')}`)];
  return { pages, sitemapXml: sitemap(urls, ymd(d.meta.generatedAt)), robotsTxt: robots(o.siteUrl), storeSlugs };
}
