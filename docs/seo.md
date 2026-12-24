# Search pages (SEO)

The app uses `#/` routes (HashRouter), which search engines don't index as separate pages. So after `vite build`, a
small generator writes plain, search-friendly HTML pages into `dist/`. Each one links into the app.

## What gets generated

`npm run build` = `tsc --noEmit && vite build && npm run build:seo`. `npm run build:seo` (`scripts/seo/generate.ts`)
reads `public/data/*.json` + `scripts/catalog/curated.json` and writes:

| Path | What | Links into the app |
|---|---|---|
| `/cards/<card id>/` | One per card (all cards): yearly fee, "Is this card worth it?", about $X back for every $100 by what you buy (normal rates; rates that need booking through a bank's travel website appear only as "Or $X … if you book through …"), free money and how often it comes back, welcome bonus (shown as "recently", offers change), how fresh the info is (checked date, or "we haven't double-checked this card yet"), sources, small print | `#/card/<id>` |
| `/best-card-for/<category>/` | One per category in `categories.json`: all catalog cards ranked by $ per $100 at normal rates, top 15 | `#/which-card/<category>` |
| `/stores/<slug>/` | Selected stores (see below): what it usually counts as, watch-outs, top 10 cards | `#/which-card/store/<name>` |
| `/cards/`, `/best-card-for/`, `/stores/` | Index pages | |
| `/sitemap.xml` | Every page above + the app home, absolute URLs, `lastmod` = `meta.generatedAt` | |
| `/robots.txt` | Allow all + `Sitemap:` line (overwrites the copy from `public/robots.txt`) | |

Code: `scripts/seo/html.ts` (escaping, slugs, relative paths), `scripts/seo/pages.ts` (page builders, pure),
`scripts/seo/generate.ts` (reads data, writes files). Money numbers and wording reuse `src/lib/plain.ts` and
`src/lib/earn.ts` (`rateFor`, `rankCards`, `rankForStore`, `dollarsPer100`, `portalLine`, `verdict`, `howOften`, …), so the
pages match the app. Each card is valued on its own (a "cash back" card that earns bank points counts as plain cash back).
Bonuses that change every 3 months use the build date (`SEO_TODAY` to override), so rebuild at least once a quarter —
every push to `main` does.

**Which stores get a page** (to avoid thin/duplicate pages): (1) every hand-checked store in
`scripts/catalog/curated.json` (always kept), (2) stores with a note or card-specific rule, (3) groceries, Costco-type
clubs, pharmacies, gas and restaurants. Within a group, brands with more known names (aliases — a stand-in for how
well-known they are, since `merchants.json` has no popularity score) come first. Limit: `SEO_STORE_LIMIT` (default 800).
The build fails if there would be 2,000+ pages.

Slugs: card pages use the card `id`. Store slugs come from the store name only (`Trader Joe's` → `trader-joes`); if two
names make the same slug, each gets a short hash of its exact name, so other pages never get renamed.

**Pages are**: plain HTML with a small inline stylesheet (white/blue/burgundy, system font, light + dark), no JavaScript, no
images except the shared OG image (absolute URL, only fetched by link previews), no external requests. All internal
links are relative (`../../cards/…`), so the same files work at `https://axat17.github.io/laabh.money/` and at
`https://perkpilot.app/`. Every bit of data text is HTML-escaped (`esc()` / the `html` template tag); JSON-LD is escaped so
it can't close its `<script>`. JSON-LD: `WebPage` + `BreadcrumbList` on every page, `CreditCard` (name, bank, yearly fee
only) on card pages, `ItemList` on category pages. Copy follows docs/UX-SPEC.md; data text passes through `plainify()`
plus `say()` (e.g. "3x" → "3 points per $1", "monthly" → "every-month").

## Settings

| Env var | Default | Use |
|---|---|---|
| `SITE_URL` | `https://perkpilot.app` | Absolute base for canonical links, OG URLs, sitemap and robots. Until the custom domain works, you can build with `SITE_URL=https://axat17.github.io/laabh.money`. Note `public/CNAME` makes GitHub Pages redirect to perkpilot.app once DNS is set, so keep the default for the real site. |
| `SEO_STORE_LIMIT` | `800` | Max store pages (curated stores are always included). |
| `SEO_TODAY` | today (UTC) | Date used for bonuses that change every 3 months. |
| `SEO_OUT` | `dist` | Output folder (must already hold the vite build). |

Tests: `scripts/seo/seo.test.ts` (escaping incl. hostile data, slug uniqueness/stability, ranking ignores portal-only
rates, banned-word scan over every page, sitemap XML validity, page-count limits, links resolve, no external assets).

## Known limitation: the service worker

`src/sw-template.js` answers **every** page navigation inside its scope with the cached app `index.html`. Search
engines don't run service workers, so indexing is fine, but a person who already has PerkPilot installed and clicks a
search result for `/cards/amex-gold/` would get the app shell at that address (with broken relative asset paths)
instead of the static page. Fix (app owner): in the SW `fetch` handler, only serve `index.html` for navigations to the
scope root (`url.href === self.registration.scope` or `…/index.html`); let other navigations go to the network.

## Getting into Google and Bing (owner steps)

Do this once the site is live at the final address (`https://perkpilot.app`). It's free.

### Google Search Console
1. Go to <https://search.google.com/search-console> and sign in.
2. **Add property** → choose **Domain** → type `perkpilot.app`.
3. Google shows a TXT record (`google-site-verification=…`). Add it at your domain registrar's DNS settings
   (type TXT, host `@`). Wait a few minutes, then press **Verify**. DNS verification covers http/https and all
   subdomains and doesn't need any code change.
   - Alternative (URL-prefix property `https://perkpilot.app/`): choose **HTML file**, download
     `google<code>.html`, put it in `public/` and push; or choose **HTML tag** and add the `<meta name="google-site-verification" …>`
     line to `index.html`'s `<head>`. Keep the file/tag forever, or verification is lost.
4. Left menu → **Sitemaps** → enter `sitemap.xml` → **Submit**. Status should become "Success" with ~960 URLs found.
5. Optional: **URL inspection** → paste `https://perkpilot.app/cards/amex-gold/` → **Request indexing** to speed up the first pages.
6. Check **Pages** (indexing report) after a week or two. "Discovered – currently not indexed" is normal for a new site.

### Bing Webmaster Tools (also feeds DuckDuckGo and Yahoo)
1. Go to <https://www.bing.com/webmasters> and sign in.
2. Easiest: **Import from Google Search Console** (after the steps above) — it copies the site and sitemap.
3. Or **Add site** → `https://perkpilot.app/` → verify with **DNS** (CNAME record Bing gives you), **XML file**
   (`BingSiteAuth.xml` into `public/`), or **meta tag** (`<meta name="msvalidate.01" …>` in `index.html`).
4. **Sitemaps** → **Submit sitemap** → `https://perkpilot.app/sitemap.xml`.

`robots.txt` already lists the sitemap, so other search engines find it on their own.

## Guides (`/guides/…`)

`scripts/seo/guides.ts` writes a guides index plus four pages: this season's and next season's bonus stores (from
`rotatingSchedule`), credit card payoff, balance transfer, and Chase 5/24. All numbers come from the app's own functions,
so they cannot drift from the app. The daily deploy keeps the bonus-store page current.
