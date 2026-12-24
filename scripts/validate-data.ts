// Validates public/data/*.json against the zod contract plus semantic rules.
// Usage: npm run validate:data   |   import { validateAll } from './validate-data'
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { z } from 'zod';
import {
  CardsFile, CategoriesFile, CurrenciesFile, MerchantsFile, Meta, CATEGORY_IDS, CardImagesFile, AirlinesFile,
} from '../src/lib/schema';
import { isCommonsHost, isIssuerHost } from './images/hosts';
import { SubscriptionsFile } from '../src/lib/v5/subscriptionsSchema';
import { LearnFile } from '../src/lib/debt/learnSchema';
import { AppRulesFile } from '../src/lib/applications/rules';

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function validDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function load<T extends z.ZodTypeAny>(dir: string, file: string, schema: T, errors: string[]): z.infer<T> | null {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  } catch (e) {
    errors.push(`${file}: cannot read/parse (${(e as Error).message})`);
    return null;
  }
  const r = schema.safeParse(raw);
  if (!r.success) {
    for (const i of r.error.issues.slice(0, 25)) errors.push(`${file}: ${i.path.join('.')}: ${i.message}`);
    return null;
  }
  return r.data;
}

function dupes(xs: string[]): string[] {
  const seen = new Set<string>(); const d = new Set<string>();
  for (const x of xs) (seen.has(x) ? d : seen).add(x);
  return [...d];
}

export function validateAll(dir: string, now: Date = new Date()): { errors: string[]; warnings: string[] } {
  const errors: string[] = []; const warnings: string[] = [];
  const today = now.toISOString().slice(0, 10);
  const cards = load(dir, 'cards.json', CardsFile, errors);
  const cats = load(dir, 'categories.json', CategoriesFile, errors);
  const currencies = load(dir, 'currencies.json', CurrenciesFile, errors);
  const merchants = load(dir, 'merchants.json', MerchantsFile, errors);
  const meta = load(dir, 'meta.json', Meta, errors);

  const catIds = new Set<string>(cats?.map(c => c.id) ?? []);
  if (cats) {
    for (const id of CATEGORY_IDS) if (!catIds.has(id)) errors.push(`categories.json: missing category "${id}"`);
    for (const d of dupes(cats.map(c => c.id))) errors.push(`categories.json: duplicate id "${d}"`);
  }
  const curIds = new Set<string>(currencies?.map(c => c.id) ?? []);
  if (currencies) {
    for (const d of dupes(currencies.map(c => c.id))) errors.push(`currencies.json: duplicate id "${d}"`);
    for (const c of currencies) {
      if (!KEBAB.test(c.id)) errors.push(`currency ${c.id}: id not kebab-case`);
      if (!(c.cppLow <= c.cppDefault && c.cppDefault <= c.cppHigh)) errors.push(`currency ${c.id}: need cppLow <= cppDefault <= cppHigh`);
      if (c.redemptionTips.length < 2 || c.redemptionTips.length > 4) warnings.push(`currency ${c.id}: expected 2-4 redemption tips, has ${c.redemptionTips.length}`);
      for (const s of c.sources) if (!s.url.startsWith('https://')) errors.push(`currency ${c.id}: non-https source ${s.url}`);
      for (const p of c.partners) if (!/^\d+(\.\d+)?:\d+(\.\d+)?$/.test(p.ratio)) errors.push(`currency ${c.id}: bad ratio "${p.ratio}" for ${p.name}`);
    }
  }
  const cardIds = new Set<string>(cards?.map(c => c.id) ?? []);

  if (cards) {
    for (const d of dupes(cards.map(c => c.id))) errors.push(`cards.json: duplicate card id "${d}"`);
    for (const c of cards) {
      const w = `card ${c.id}`;
      if (!KEBAB.test(c.id)) errors.push(`${w}: id not kebab-case`);
      if (currencies && !curIds.has(c.currencyId)) errors.push(`${w}: currencyId "${c.currencyId}" not in currencies.json`);
      for (const d of dupes(c.benefits.map(b => b.id))) errors.push(`${w}: duplicate benefit id "${d}"`);
      for (const b of c.benefits) {
        if (!KEBAB.test(b.id)) errors.push(`${w}: benefit id "${b.id}" not kebab-case`);
        if (b.expiresOn && !validDate(b.expiresOn)) errors.push(`${w}: benefit ${b.id} invalid expiresOn "${b.expiresOn}"`);
      }
      // "3x on everything else" must be baseEarn; a store-only bonus must carry its brand, or it would win every store.
      for (const e of c.earn) if (e.category === 'other' && !e.rotating && !e.brand) errors.push(`${w}: a bonus on "other" needs a brand (or use baseEarn)`);
      for (const e of c.earn) if (!e.brand && !e.rotating && e.note && /^[A-Z][\w’'. ]+ purchases$/.test(e.note)) errors.push(`${w}: "${e.note}" looks like one brand only; set earn.brand`);
      for (const e of c.earn) if (!catIds.has(e.category)) errors.push(`${w}: earn category "${e.category}" not in categories.json`);
      for (const q of c.rotatingSchedule) for (const k of q.categories) if (!catIds.has(k)) errors.push(`${w}: rotating category "${k}" unknown`);
      if (c.rotatingSchedule.length && !c.earn.some(e => e.rotating) && !c.tags.includes('rotating')) warnings.push(`${w}: has rotatingSchedule but no rotating earn/tag`);
      if (!validDate(c.lastVerified)) errors.push(`${w}: invalid lastVerified "${c.lastVerified}"`);
      else if (c.lastVerified > today) errors.push(`${w}: lastVerified ${c.lastVerified} is in the future`);
      for (const s of c.sources) if (!s.url.startsWith('https://')) errors.push(`${w}: non-https source ${s.url}`);
      if (c.confidence === 'from-training-needs-check') warnings.push(`${w}: confidence 'from-training-needs-check'`);
    }
    if (meta && meta.cardCount !== cards.length) errors.push(`meta.json: cardCount ${meta.cardCount} != ${cards.length} cards`);
  }
  if (meta && !validDate(meta.generatedAt.slice(0, 10))) errors.push(`meta.json: invalid generatedAt "${meta.generatedAt}"`);

  if (merchants) {
    const names = merchants.map(m => m.name.toLowerCase());
    for (const d of dupes(names)) errors.push(`merchants.json: duplicate merchant "${d}"`);
    for (const m of merchants) {
      if (catIds.size && !catIds.has(m.category)) errors.push(`merchant ${m.name}: category "${m.category}" unknown`);
      for (const o of m.overrides) {
        if (cards && !cardIds.has(o.cardId)) errors.push(`merchant ${m.name}: override cardId "${o.cardId}" not in cards.json`);
        if (catIds.size && !catIds.has(o.category)) errors.push(`merchant ${m.name}: override category "${o.category}" unknown`);
      }
    }
  }
  // src/data/subscriptions.json (next to public/, found from the data dir): zod + every credit it names must exist on that card.
  const subsPath = join(dir, '..', '..', 'src', 'data');
  if (existsSync(join(subsPath, 'subscriptions.json'))) {
    const subs = load(subsPath, 'subscriptions.json', SubscriptionsFile, errors);
    if (subs) {
      for (const d of dupes(subs.map(s => s.id))) errors.push(`subscriptions.json: duplicate id "${d}"`);
      for (const s of subs) for (const c of s.credits) {
        const card = cards?.find(x => x.id === c.cardId);
        if (cards && !card) errors.push(`subscriptions.json: ${s.id}: cardId "${c.cardId}" not in cards.json`);
        else if (card && !card.benefits.some(b => b.id === c.benefitId)) errors.push(`subscriptions.json: ${s.id}: ${c.cardId} has no benefit "${c.benefitId}"`);
      }
    }
  }
  if (existsSync(join(subsPath, 'airlines.json'))) {
    const air = load(subsPath, 'airlines.json', AirlinesFile, errors);
    if (air) {
      for (const d of dupes(air.map(a => a.program))) errors.push(`airlines.json: duplicate program "${d}"`);
      for (const d of dupes(air.map(a => a.airline))) errors.push(`airlines.json: duplicate airline "${d}"`);
      for (const a of air) if (!validDate(a.verified)) errors.push(`airlines.json: ${a.program}: invalid verified date`);
      const known = new Set(air.map(a => a.program));
      for (const c of currencies ?? []) for (const p of c.partners) if (p.type === 'airline' && !known.has(p.name)) errors.push(`airlines.json: missing program "${p.name}" (partner of ${c.id})`);
    }
  }
  if (existsSync(join(subsPath, 'learn.json'))) load(subsPath, 'learn.json', LearnFile, errors); // Learn topics (Debt & loans)
  if (existsSync(join(subsPath, 'appRules.json'))) load(subsPath, 'appRules.json', AppRulesFile, errors); // Card application rules
  if (existsSync(join(dir, 'card-images.json'))) validateCardImages(dir, cardIds, errors);
  return { errors, warnings };
}

export function validateCardImages(dir: string, cardIds: Set<string>, errors: string[]) {
  const imgs = load(dir, 'card-images.json', CardImagesFile, errors);
  for (const [id, e] of Object.entries(imgs ?? {})) {
    if (cardIds.size && !cardIds.has(id)) errors.push(`card-images.json: "${id}" is not a card id in cards.json`);
    const host = new URL(e.url).hostname;
    const ok = isIssuerHost(host) || (isCommonsHost(host) && !!e.license && !!e.author);
    if (!ok) errors.push(`card-images.json: ${id}: host ${host} is not an allowed issuer/network domain (Commons needs license+author)`);
    if (e.w < 200 || e.w / e.h < 1 || e.w / e.h > 1.84) errors.push(`card-images.json: ${id}: implausible dimensions ${e.w}x${e.h}`);
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  const dir = process.argv[2] ? resolve(process.argv[2]) : resolve(fileURLToPath(new URL('.', import.meta.url)), '../public/data');
  const { errors, warnings } = validateAll(dir);
  for (const w of warnings) console.warn(`WARN  ${w}`);
  for (const e of errors) console.error(`ERROR ${e}`);
  console.log(`\n${errors.length} error(s), ${warnings.length} warning(s)`);
  process.exit(errors.length ? 1 : 0);
}
