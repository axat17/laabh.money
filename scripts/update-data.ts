/* Laabh data pipeline. Usage: tsx scripts/update-data.ts [--card id]... [--write] [--dry-run] [--offline] [--data dir] [--staging dir]
   Default is a dry run: candidates + report go to the staging dir; public/data is touched only with --write.
   With no ANTHROPIC_API_KEY (or --offline) fixtures from scripts/fixtures are used and nothing is fetched. */
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Card, CardsFile } from '../src/lib/schema';
import { buildPrompt, callClaude, parseLlmOutput, type LlmClient, type SourceText } from './lib/extract';
import { createFetcher } from './lib/fetcher';
import { mergeCard, staleCards } from './lib/merge';
import { diffCards, formatReport } from './lib/diff';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');

export interface Args { cards: string[]; write: boolean; offline: boolean; data: string; staging: string }
export function parseArgs(argv: string[], hasKey: boolean): Args {
  const a: Args = { cards: [], write: false, offline: !hasKey, data: join(root, 'public/data'), staging: join(root, '.staging/data') };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (x === '--card') a.cards.push(argv[++i]);
    else if (x === '--write') a.write = true;
    else if (x === '--dry-run') a.write = false;
    else if (x === '--offline') a.offline = true;
    else if (x === '--data') a.data = resolve(argv[++i]);
    else if (x === '--staging') a.staging = resolve(argv[++i]);
    else throw new Error(`unknown argument ${x}`);
  }
  if (a.write && a.offline) throw new Error('--write requires ANTHROPIC_API_KEY (fixture mode never writes)');
  return a;
}

const readJson = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const today = () => new Date().toISOString().slice(0, 10);

export async function run(argv: string[], env = process.env, client?: LlmClient): Promise<number> {
  const args = parseArgs(argv, !!env.ANTHROPIC_API_KEY);
  const cfg = readJson(join(here, 'sources.json'));
  const g = cfg.global;
  const cardsPath = join(args.data, 'cards.json');
  const existing: Card[] = existsSync(cardsPath) ? CardsFile.parse(readJson(cardsPath)) : [];
  const byId = new Map(existing.map((c) => [c.id, c]));
  const ids: string[] = args.cards.length ? args.cards : [...new Set<string>([...existing.map((c) => c.id), ...Object.keys(cfg.cards)])];

  if (!args.offline && !client) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }) as unknown as LlmClient;
  }
  const fetchPage = createFetcher(g);
  const schemaHint = Object.keys(Card.shape).join(', ');
  const result = new Map(byId);
  const skipped: string[] = [];

  for (const id of ids) {
    const srcs: { url: string; kind: 'issuer' | 'aggregator' }[] = cfg.cards[id] ?? [];
    try {
      let llmText: string;
      let fetched: SourceText[];
      if (args.offline) {
        const fx = join(here, 'fixtures', `${id}.llm.json`);
        if (!existsSync(fx)) { skipped.push(`${id}: no fixture (offline mode)`); continue; }
        llmText = readFileSync(fx, 'utf8');
        fetched = srcs.map((s) => ({ ...s, text: 'fixture' }));
      } else {
        if (!srcs.length) { skipped.push(`${id}: no sources configured`); continue; }
        fetched = [];
        for (const s of srcs) {
          const r = await fetchPage(s.url);
          if (r.ok) fetched.push({ ...s, text: r.text.slice(0, g.maxCharsPerSourceForLlm) });
          else skipped.push(`${id}: ${s.url} not fetched (${r.reason})`);
        }
        if (!fetched.length) { skipped.push(`${id}: no source could be fetched; unchanged`); continue; }
        llmText = await callClaude(client!, buildPrompt(id, byId.get(id), fetched, schemaHint));
      }
      const { raw, parsed } = parseLlmOutput(llmText);
      result.set(id, mergeCard(id, byId.get(id), raw, parsed, fetched, today()).card);
    } catch (e) {
      skipped.push(`${id}: rejected (${e instanceof Error ? e.message.split('\n')[0].slice(0, 300) : String(e)})`);
    }
  }

  const candidate = [...result.values()];
  mkdirSync(args.staging, { recursive: true });
  if (existsSync(args.data)) cpSync(args.data, args.staging, { recursive: true });
  writeFileSync(join(args.staging, 'cards.json'), JSON.stringify(candidate, null, 2) + '\n');
  writeFileSync(join(args.staging, 'meta.json'), JSON.stringify({ generatedAt: new Date().toISOString(), schemaVersion: 1, cardCount: candidate.length }, null, 2) + '\n');

  let errors: string[] = [], warnings: string[] = [];
  try {
    const mod = './validate-data'; // resolved at runtime; owned by another agent
    const { validateAll } = (await import(mod)) as { validateAll(d: string): Promise<{ errors: string[]; warnings: string[] }> | { errors: string[]; warnings: string[] } };
    const v = await validateAll(args.staging);
    errors = v.errors; warnings = v.warnings;
  } catch (e) { warnings.push(`validateAll unavailable: ${e instanceof Error ? e.message : e}`); }

  const diff = diffCards(existing, candidate);
  const stale = staleCards(candidate, new Date(), g.staleAfterDays);
  const report = formatReport(diff, { stale, errors, warnings, skipped });
  writeFileSync(join(args.staging, 'report.md'), report + '\n');
  console.log(report);
  console.log(`\nStaging: ${args.staging}${args.offline ? ' (fixture mode)' : ''}`);

  if (errors.length) { console.error('Validation failed; public/data not modified.'); return 1; }
  if (args.write) {
    mkdirSync(args.data, { recursive: true });
    for (const f of ['cards.json', 'meta.json']) cpSync(join(args.staging, f), join(args.data, f));
    console.log('Wrote public/data.');
  } else console.log('Dry run: public/data untouched (use --write).');
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e); process.exit(1); });
}
