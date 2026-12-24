> **Not in use since 24 December 2026.** The site shows small bank logos (`src/components/CardLogo.tsx`) and loads no card pictures. This page is kept for the old finder script.

# Card images

## Approach
`scripts/images/discover.ts` finds, for each card, the **issuer's own public card-art URL** and stores only that URL (plus
size and provenance) in `public/data/card-images.json`. We never download, copy, resize or host issuer images. The browser
loads the URL directly (`<img referrerpolicy="no-referrer" loading="lazy">`) and falls back to the generated art on error
(UI: `useCardImage` in `src/lib/cardImages.ts`, `CardArt`; setting `showPictures` under More). Schema: `cardImageSchema` in `src/lib/schema.ts`; loader: `loadCardImages()` in
`src/lib/data.tsx` (returns `{}` when the file is missing/invalid).

## Legal posture
- Inline links only; no hosting. Nominative use, to identify the product. Attribution: "Card images belong to their issuers".
- Issuer/network domains and their CDNs only (`scripts/images/hosts.ts`). Never affiliate/aggregator sites. Enforced by
  discovery, the zod-checked file and `npm run validate:data`.
- Wikimedia Commons is a secondary source and only for files with an explicit PD/CC0/CC BY(-SA) licence; `license`, `author`
  and `attribution` are recorded in the entry (validator requires license+author for wikimedia hosts).
- Takedown: delete the card's entry from `card-images.json` (and from `overrides.json`/Supabase if present). The UI then
  uses generated art.

## Discovery
Per card: pages = issuer-host sources from cards.json / `scripts/watch/sources.json` / Supabase catalog (if env set).
Fetched politely via the watch fetcher (robots.txt, 3 s/host, retries, UA `PerkPilotBot/1.0`, size caps). Candidate strategies
(ranked): JSON-LD `image` (Product 90) > `<img>/<picture>/srcset/data-src` naming the card (80) or "card art" classes (75) >
issuer CDN patterns (65) > `og:image` (60) > `twitter:image` (55). Logo/icon/banner/hero/sprite paths are rejected; each
chosen URL is validated with a real GET: 200, `image/*`, <= 1.5 MB, png/jpg/webp/avif (svg only with a viewBox), dimensions
read from the bytes, width >= 200, ratio (w/h) 1.0-1.8. An existing entry is re-validated and kept if still good.
CDN patterns (in `extract.ts` `CDN_PATTERNS`): Amex `icm.aexp-static.com` card art, Chase `creditcards.chase.com`/`media.chase.com`,
Capital One `ui.capitalone.com`, plus Citi, Discover, Wells Fargo, BofA, U.S. Bank, Barclays, Apple path patterns.
These patterns are best-effort guesses and are NOT yet verified against live markup (see Limits).

## Run
```
npx tsx scripts/images/discover.ts --limit 10 --dry-run      # preview
npx tsx scripts/images/discover.ts --only amex-gold          # one card (repeatable)
npx tsx scripts/images/discover.ts --concurrency 4 --no-commons
```
Writes `public/data/card-images.json` (sorted by id) and `scripts/images/report.md` (found/missed with reasons).
`scripts/images/submit.ts` sends suggestions (`kind:'card', path:['image']`) via `bot_submit` when `PERKPILOT_BOT_TOKEN`
is set. CI: `.github/workflows/card-images.yml` (monthly + manual) commits to branch `bot/card-images`, uploads artifacts.

## Add / override / remove
- Override: add `{ "card-id": "https://issuer.host/path.png" }` to `scripts/images/overrides.json`; it is validated like any other URL (issuer host, shape, size) on the next run.
- Remove: delete the entry in `card-images.json` and any override (otherwise the next run may re-find it).

## Limits
- Verified in the build sandbox: only unit tests on fixtures. All issuer hosts failed DNS (ENOTFOUND, outside the session's allowed network domains), including via WebFetch, so Amex, Chase, Capital One, Citi, Discover, Apple, Wells Fargo, BofA and U.S. Bank markup was **not** observed and rules are untuned. Run `--limit 10 --dry-run` where the network is open and tune `CDN_PATTERNS` from the report.
- JS-rendered pages (no static markup) and bot-blocked pages (403/robots) are reported as missed; we never work around blocks.
- Issuers may rotate image URLs; the monthly run re-validates and replaces dead ones.
