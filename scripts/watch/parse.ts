/* Rule-based offer parsing shared by all strategies: give it a piece of text (a whole page, a table cell, a string
   from embedded JSON) and it returns every offer fact it can read with certainty. No AI, no guessing: patterns are
   deliberately strict and ambiguous phrases (several categories, rotating categories) are skipped. */
import type { CategoryId } from '../../src/lib/schema';
import { cleanText } from './text';

export type Period = 'monthly' | 'quarterly' | 'semiannual' | 'annual' | 'multiyear';
export type Fact =
  | { field: 'annualFeeUsd'; value: number; start: number; end: number }
  | { field: 'firstYearAnnualFeeWaived'; value: boolean; start: number; end: number }
  | { field: 'foreignTxFeePct'; value: number; start: number; end: number }
  | { field: 'introApr'; value: true; start: number; end: number }
  | { field: 'signupBonus.amount' | 'signupBonus.spendUsd' | 'signupBonus.months'; value: number; start: number; end: number }
  | { field: 'signupBonus.unit'; value: 'points' | 'miles' | 'usd'; start: number; end: number }
  | { field: 'baseEarn'; value: number; start: number; end: number }
  | { field: `earn.${string}`; value: number; start: number; end: number }
  | { field: 'credit'; value: { valueUsd: number; period?: Period; name: string }; start: number; end: number };

const WORDNUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, eighteen: 18, 'twenty-four': 24 };
const MONTHS = '(\\d{1,2}|one|two|three|four|five|six|nine|twelve|fifteen|eighteen)';
export function num(raw: string): number | undefined {
  const k = raw.trim().toLowerCase().replace(/^\$/, '');
  if (k in WORDNUM) return WORDNUM[k];
  const m = k.match(/^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(k)?$/);
  if (!m) return undefined;
  const n = Number(m[1].replace(/,/g, '') + (m[2] ? `.${m[2]}` : ''));
  return m[3] ? n * 1000 : n;
}

/** Text as the patterns see it: ®/™ removed, quotes/dashes unified, all whitespace collapsed to single spaces. */
export const flat = (s: string) => cleanText(s).replace(/\s+/g, ' ');

// Categories: phrase keywords -> schema category. Order matters only for readability; a phrase must hit exactly one.
const CATEGORY_WORDS: [CategoryId, RegExp][] = [
  ['groceries', /\b(?:supermarkets?|grocery|groceries)\b/],
  ['dining', /\b(?:dining|restaurants?|takeout)\b/],
  ['gas', /\b(?:gas(?: stations?)?|fuel|ev charging)\b/],
  ['flights', /\b(?:flights?|airfare|airlines?)\b/],
  ['hotels', /\b(?:hotels?|hotel stays)\b/],
  ['transit', /\b(?:transit|rideshare|commuting|tolls)\b/],
  ['streaming', /\bstreaming\b/],
  ['online-shopping', /\bonline (?:retail|shopping|purchases)\b/],
  ['drugstore', /\b(?:drugstores?|pharmac(?:y|ies))\b/],
  ['entertainment', /\bentertainment\b/],
  ['utilities', /\butilities\b/],
  ['wholesale-clubs', /\bwholesale clubs?\b/],
  ['travel', /\b(?:travel|car rentals?|rental cars?)\b/],
];
const AMBIGUOUS = /\b(?:rotat\w*|quarter\w*|categor(?:y|ies) (?:you|of your) choice|you choose|choice category|top (?:eligible )?spend(?:ing)? category|select categories|bonus categories|activate|each billing cycle|top two)\b/;
const BASE = /^(?:all (?:other )?(?:eligible )?purchases|every(?:thing)? (?:else|purchase)|every purchase|all other spend|other purchases|everyday purchases)\b/;

/** The one schema category a phrase like "dining at restaurants, including takeout" names, or undefined. */
export function mapCategory(phrase: string): CategoryId | 'base' | undefined {
  const p = phrase.toLowerCase().trim().slice(0, 70);
  if (AMBIGUOUS.test(p)) return undefined;
  if (BASE.test(p)) return 'base';
  // "travel" in "flights booked through X Travel" is a portal name, not a category: drop "through/via/with ... travel".
  const q = p.replace(/\b(?:through|via|with|on|using) (?:[a-z]+ ){0,3}travel\b.*$/, '');
  const hits = new Set(CATEGORY_WORDS.filter(([, re]) => re.test(q)).map(([c]) => c));
  return hits.size === 1 ? [...hits][0] : undefined;
}

export function detectPeriod(s: string): Period | undefined {
  const l = s.toLowerCase();
  if (/\b(?:monthly|each month|every month|per month|a month)\b/.test(l)) return 'monthly';
  if (/\b(?:quarterly|each quarter|every quarter|per quarter)\b/.test(l)) return 'quarterly';
  if (/\b(?:semi-?annual(?:ly)?|twice a year|every six months|every 6 months|biannual(?:ly)?|january (?:through|to|-) june|jan(?:uary)?\.? ?- ?jun)\b/.test(l)) return 'semiannual';
  if (/\b(?:every (?:4|four|5|five) years)\b/.test(l)) return 'multiyear';
  if (/\b(?:annual(?:ly)?|each (?:calendar |card ?member |anniversary )?year|every (?:calendar )?year|per (?:calendar )?year|a year|yearly)\b/.test(l)) return 'annual';
  return undefined;
}

const CREDIT_STOP = new Set(['in', 'of', 'up', 'to', 'a', 'an', 'the', 'and', 'or', 'your', 'with', 'per', 'for', 'statement', 'credit', 'credits', 'annual', 'yearly', 'monthly', 'quarterly', 'semi-annual', 'each', 'every', 'year', 'month', 'back', 'total', 'over', 'value']);
export const creditTokens = (s: string) => s.toLowerCase().replace(/[^a-z0-9& -]/g, ' ').split(/[\s-]+/).filter((t) => t && !CREDIT_STOP.has(t));

/** Every fact in `text`. Positions refer to flat(text). */
export function parseFacts(input: string): Fact[] {
  const t = flat(input).replace(/\bU\.S\./g, 'U-S-'); // same length, so positions still match flat(input)
  const out: Fact[] = [];
  const used: [number, number][] = [];
  const free = (s: number, e: number) => !used.some(([a, b]) => s < b && a < e);
  const each = (re: RegExp, fn: (m: RegExpMatchArray, s: number, e: number) => void) => {
    for (const m of t.matchAll(re)) { const s = m.index!, e = s + m[0].length; if (free(s, e)) fn(m, s, e); }
  };

  // Annual fee: "$0 intro annual fee for the first year, then $95" first (so the $0 is never read as the fee).
  each(/(?:annual fee:? )?\$0 (?:intro(?:ductory)? )?(?:annual fee )?(?:for |in )?(?:the |your )?first year,? (?:then|and then|after that,?|thereafter) (?:a |an )?\$(\d{1,3}(?:,\d{3})?|\d{1,4})(?: annual fee)?/gi, (m, s, e) => {
    const near = t.slice(Math.max(0, s - 40), e).toLowerCase();
    if (!near.includes('annual fee')) return;
    out.push({ field: 'annualFeeUsd', value: num(m[1])!, start: s, end: e }, { field: 'firstYearAnnualFeeWaived', value: true, start: s, end: e });
    used.push([s, e]);
  });
  each(/(?<![\d,.])\$(\d{1,3}(?:,\d{3})?|\d{1,4}) annual fee\b/gi, (m, s, e) => { out.push({ field: 'annualFeeUsd', value: num(m[1])!, start: s, end: e }); used.push([s, e]); });
  each(/\bannual fee(?::| of| is| -)? \$(\d{1,3}(?:,\d{3})?|\d{1,4})(?![\d,])(?! (?:intro|for the first))/gi, (m, s, e) => { out.push({ field: 'annualFeeUsd', value: num(m[1])!, start: s, end: e }); used.push([s, e]); });
  each(/\bno annual fee\b|\bannual fee:? (?:none|\$0)\b(?! intro)/gi, (_m, s, e) => { out.push({ field: 'annualFeeUsd', value: 0, start: s, end: e }); used.push([s, e]); });

  // Foreign transaction fee.
  each(/\b(?:no|\$0) foreign (?:transaction|exchange|purchase) fees?\b|\bforeign (?:transaction|purchase) fees?:? (?:none|\$0)\b/gi, (_m, s, e) => out.push({ field: 'foreignTxFeePct', value: 0, start: s, end: e }));
  each(/\b(\d(?:\.\d{1,2})?)% (?:of each (?:transaction|purchase) (?:in U-S- dollars )?)?foreign (?:transaction|purchase) fee/gi, (m, s, e) => out.push({ field: 'foreignTxFeePct', value: num(m[1])!, start: s, end: e }));
  each(/\bforeign (?:transaction|purchase) fees?:? (?:of |is |are )?(?:either )?(\d(?:\.\d{1,2})?)%/gi, (m, s, e) => out.push({ field: 'foreignTxFeePct', value: num(m[1])!, start: s, end: e }));

  // Intro APR (presence only; not a catalog field, reported as an observation).
  each(/\b0% intro(?:ductory)? apr\b/gi, (_m, s, e) => out.push({ field: 'introApr', value: true, start: s, end: e }));

  // Signup bonus (points/miles): amount, unit, spend, months must all be in one sentence.
  each(new RegExp(`(?:\\b(?:earn|get|receive|enjoy) )?(?:an? )?(?:extra |additional |bonus )?(?<![\\d,$])(\\d{1,3}(?:,\\d{3})+|\\d{2,3}k) ((?:[a-z+&]+ ){0,4}?)(points|miles)\\b[^.$]{0,80}?\\b(?:after|once|when) (?:you )?(?:make |spend(?:ing)? |use your card to make )?\\$(\\d{1,3}(?:,\\d{3})*|\\d+)(?: or more)?[^.]{0,80}?\\b(?:first|within) (?:the )?${MONTHS} months`, 'gi'), (m, s, e) => {
    out.push({ field: 'signupBonus.amount', value: num(m[1])!, start: s, end: e }, { field: 'signupBonus.unit', value: m[3].toLowerCase() === 'miles' ? 'miles' : 'points', start: s, end: e },
      { field: 'signupBonus.spendUsd', value: num(m[4])!, start: s, end: e }, { field: 'signupBonus.months', value: num(m[5])!, start: s, end: e });
    used.push([s, e]);
  });
  // Signup bonus (cash): "$200 cash rewards bonus after you spend $500 on purchases in the first 3 months".
  each(new RegExp(`(?<![\\d,])\\$(\\d{2,4}) (?:(?:cash|online|rewards|back|welcome|one-time|statement) ){0,3}(?:bonus|cash back|statement credit|cash rewards|cash)\\b[^.$]{0,60}?\\b(?:after|once|when) (?:you )?(?:make |spend(?:ing)? )\\$(\\d{1,3}(?:,\\d{3})*|\\d+)(?: or more)?[^.]{0,80}?\\b(?:first|within) (?:the )?${MONTHS} months`, 'gi'), (m, s, e) => {
    out.push({ field: 'signupBonus.amount', value: num(m[1])!, start: s, end: e }, { field: 'signupBonus.unit', value: 'usd', start: s, end: e },
      { field: 'signupBonus.spendUsd', value: num(m[2])!, start: s, end: e }, { field: 'signupBonus.months', value: num(m[3])!, start: s, end: e });
    used.push([s, e]);
  });

  // Earn rates: "4X Membership Rewards points at U.S. supermarkets", "3% cash back on dining", "2 miles per $1 on every purchase".
  each(/(?<![\d.$,])(\d{1,2}(?:\.\d{1,2})?)(?:(x)|(%)|( (?:points?|miles?)))(?: (?:[a-z+]+ ){0,3}?(?:points?|miles?|cash back|cash rewards|back))?(?: total)?(?: per (?:dollar|\$1)(?: spent)?)? (?:on|at|for) ([^.;:!?()]{3,90})/gi, (m, s, e) => {
    if (m[3] && !/cash|back|rewards/i.test(m[0])) return; // "5% of ..." is not an earn rate
    const mult = num(m[1]);
    if (mult === undefined || mult <= 0 || mult > 25) return;
    const cat = mapCategory(m[5]);
    if (!cat) return;
    if (cat === 'base') out.push({ field: 'baseEarn', value: mult, start: s, end: e });
    else out.push({ field: `earn.${cat}`, value: mult, start: s, end: e });
  });

  // Named credits: "$15 in Uber Cash each month", "$300 annual travel credit", "up to $100 statement credit for Global Entry every 4 years".
  each(/(?<![\d,])\$(\d{1,4})(?: (annual|yearly|monthly|quarterly|semi-annual))?(?: (?:in|of))? ((?:[A-Za-z0-9&'+-]+ ){0,4}?)(statement credits?|credits?|cash)\b/gi, (m, s, e) => {
    const before = t.slice(Math.max(0, s - 50), s).toLowerCase(), after = t.slice(e, e + 80).toLowerCase();
    if (/\b(?:earn|bonus|welcome|offer|get)\b[^$]*$/.test(before) && /\bafter (?:you )?spend/.test(after)) return; // signup bonus
    if (/^\s*limit\b/.test(after) || /\b(?:cash back|cash rewards)\b/.test(m[0].toLowerCase())) return;
    const name = [...creditTokens(m[3]), ...(m[4].toLowerCase() === 'cash' ? ['cash'] : [])].join(' ');
    if (!creditTokens(m[3]).length) return;
    const period = detectPeriod(m[2] ?? '') ?? detectPeriod(after.split(/[.;]/)[0]) ?? detectPeriod(before.slice(-25));
    out.push({ field: 'credit', value: { valueUsd: num(m[1])!, period, name }, start: s, end: e });
  });
  return out;
}
