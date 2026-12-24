// Writes the static search pages into dist/ after `vite build`. Usage: npm run build:seo
// Env: SITE_URL (default https://perkpilot.app), SEO_STORE_LIMIT (default 800), SEO_TODAY (YYYY-MM-DD, default today UTC),
//      SEO_OUT (default dist). See docs/seo.md.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite, DEFAULT_STORE_LIMIT, type SeoData } from './pages';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = <T>(p: string): T => JSON.parse(readFileSync(join(root, p), 'utf8')) as T;

export function loadData(): SeoData {
  return {
    cards: read('public/data/cards.json'),
    categories: read('public/data/categories.json'),
    merchants: read('public/data/merchants.json'),
    currencies: read('public/data/currencies.json'),
    meta: read('public/data/meta.json'),
    curatedNames: read<{ name: string }[]>('scripts/catalog/curated.json').map(m => m.name),
  };
}

export function siteUrlFromEnv(v = process.env.SITE_URL): string {
  const u = (v || 'https://perkpilot.app').trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^/\s]+(\/[^\s]*)?$/.test(u)) throw new Error(`SITE_URL must be an absolute http(s) URL, got: ${v}`);
  return u;
}

function main() {
  const t0 = Date.now();
  const out = resolve(root, process.env.SEO_OUT ?? 'dist');
  if (!existsSync(join(out, 'index.html'))) throw new Error(`${out}/index.html not found — run vite build first.`);
  const today = process.env.SEO_TODAY ?? new Date().toISOString().slice(0, 10);
  const storeLimit = Number(process.env.SEO_STORE_LIMIT ?? DEFAULT_STORE_LIMIT);
  const siteUrl = siteUrlFromEnv();
  const site = buildSite(loadData(), { siteUrl, today, storeLimit });
  for (const d of ['cards', 'best-card-for', 'stores', 'guides']) rmSync(join(out, d), { recursive: true, force: true });
  for (const p of site.pages) {
    const f = join(out, p.path);
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, p.html);
  }
  writeFileSync(join(out, 'sitemap.xml'), site.sitemapXml);
  writeFileSync(join(out, 'robots.txt'), site.robotsTxt);
  const n = (pre: string) => site.pages.filter(p => p.path.startsWith(pre) && p.path.split('/').length > 2).length;
  console.log(`SEO pages: ${site.pages.length} (cards ${n('cards/')}, categories ${n('best-card-for/')}, stores ${n('stores/')}, guides ${n('guides/')}, 4 index) → ${out} for ${siteUrl} in ${Date.now() - t0} ms`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
