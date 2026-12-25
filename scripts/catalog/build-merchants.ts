// Builds public/data/merchants.json (+ merchants-more.json long tail) from the open name-suggestion-index (NSI)
// merged with hand-curated overrides. See docs/store-catalog.md.
//
// Usage:
//   npm pack name-suggestion-index --pack-destination .staging/nsi && tar xzf .staging/nsi/*.tgz -C .staging/nsi
//   npx tsx scripts/catalog/build-merchants.ts [--nsi .staging/nsi/package/dist/json/nsi.json] [--out public/data]
//                                              [--split-over-kb 400] [--budget-kb 250] [--summary <md file>] [--check]
// Output: one merchants.json while the whole catalog is <= --split-over-kb. Above that, merchants.json keeps curated +
// regional + the strongest brands (<= --budget-kb) and the long tail goes to merchants-more.json (same schema).
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MerchantsFile, type Merchant } from '../../src/lib/schema';
import { collectCandidates, groupCandidates, mergeCatalog, normKey, serialize, splitCatalog, type NsiFile, type RegionalGrocer } from './catalog';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');

function arg(name: string, def?: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
}

const nsiPath = resolve(arg('nsi', process.env.NSI_JSON ?? join(root, '.staging/nsi/package/dist/json/nsi.json'))!);
const outDir = resolve(arg('out', join(root, 'public/data'))!);
const budget = Number(arg('budget-kb', '250')) * 1024;
const splitOver = Number(arg('split-over-kb', '400')) * 1024;
const summaryPath = arg('summary');
const checkOnly = process.argv.includes('--check');

if (!existsSync(nsiPath)) {
  console.error(`NSI data not found at ${nsiPath}. Run: npm pack name-suggestion-index --pack-destination .staging/nsi && tar xzf .staging/nsi/*.tgz -C .staging/nsi`);
  process.exit(2);
}

const nsi = JSON.parse(readFileSync(nsiPath, 'utf8')) as NsiFile;
if (!nsi || typeof nsi !== 'object' || !nsi.nsi) throw new Error('Unexpected NSI format (missing "nsi" key)');
const curated = MerchantsFile.parse(JSON.parse(readFileSync(join(here, 'curated.json'), 'utf8')));
const regional = JSON.parse(readFileSync(join(here, 'regional-grocers.json'), 'utf8')) as RegionalGrocer[];

const cands = collectCandidates(nsi);
const groups = groupCandidates(cands);
// Well-known restaurants NSI doesn't list (it only covers chains). Hand-kept; any other name still works in the app.
const restaurants = JSON.parse(readFileSync(join(here, 'restaurants.json'), 'utf8')) as { name: string; aliases?: string[] }[];
const known = new Set(groups.map(g => g.key));
for (const r of restaurants) if (!known.has(normKey(r.name))) groups.push({ key: normKey(r.name), name: r.name, category: 'dining', aliases: r.aliases ?? [], tier: 'main', priority: 60, tagPaths: [] });
const entries = mergeCatalog(curated, regional, groups);
const { main, more } = splitCatalog(entries, Buffer.byteLength(serialize(entries)) <= splitOver ? Infinity : budget);

// Safety: every curated + regional merchant must be in the main file, unchanged in category/note/overrides.
const mainByKey = new Map(main.map(m => [normKey(m.name), m]));
for (const c of curated) {
  const m = mainByKey.get(normKey(c.name));
  if (!m || m.category !== c.category || m.note !== c.note || JSON.stringify(m.overrides) !== JSON.stringify(c.overrides)) {
    throw new Error(`curated merchant "${c.name}" was lost or changed`);
  }
}
for (const r of regional) if (!mainByKey.has(normKey(r.name))) throw new Error(`regional grocer "${r.name}" missing from main file`);
const allKeys = [...main, ...more].map(m => normKey(m.name));
if (new Set(allKeys).size !== allKeys.length) throw new Error('duplicate merchants after merge');
MerchantsFile.parse(main); MerchantsFile.parse(more);

const mainJson = serialize(main); const moreJson = serialize(more);
const count = (ms: Merchant[]) => ms.reduce<Record<string, number>>((a, m) => ((a[m.category] = (a[m.category] ?? 0) + 1), a), {});
const kb = (s: string) => (Buffer.byteLength(s) / 1024).toFixed(0);
const version = nsi._meta?.version ?? 'unknown';
const summary = [
  `### Store catalog build`,
  ``,
  `- name-suggestion-index version: \`${version}\``,
  `- NSI US candidates: ${cands.length} → ${groups.length} brands after grouping`,
  `- merchants.json: **${main.length}** stores (${kb(mainJson)} KB), merchants-more.json: **${more.length}** stores (${kb(moreJson)} KB)`,
  `- curated entries kept: ${curated.length}; regional grocers: ${regional.length}`,
  ``,
  `| Category | main | more |`, `|---|---:|---:|`,
  ...Object.keys({ ...count(main), ...count(more) }).sort().map(c => `| ${c} | ${count(main)[c] ?? 0} | ${count(more)[c] ?? 0} |`),
  ``,
].join('\n');
console.log(summary);
if (summaryPath) { mkdirSync(dirname(resolve(summaryPath)), { recursive: true }); writeFileSync(resolve(summaryPath), summary); }

if (!checkOnly) {
  writeFileSync(join(outDir, 'merchants.json'), mainJson);
  const morePath = join(outDir, 'merchants-more.json');
  if (more.length) writeFileSync(morePath, moreJson); else rmSync(morePath, { force: true });
  console.log(`Wrote ${join(outDir, 'merchants.json')}${more.length ? ' and merchants-more.json' : ' (no long-tail file needed)'}`);
}
