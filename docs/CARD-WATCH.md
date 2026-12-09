# Card watch (v2): suggestions, not edits

A free, rule-based robot (no AI, no paid APIs) that runs on GitHub Actions every day at 11:17 UTC, reads issuer
pages, finds new cards, and sends what it finds to Supabase as **suggestions**. The owner accepts or rejects each
one in the app (**Admin → Suggestions**). It never edits data files, never opens PRs or issues.

Code: `scripts/watch/`. Workflow: `.github/workflows/card-watch.yml`. Tests: `npx vitest run scripts/watch`.

## What one run does

1. **Loads the catalog.** With `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` set it reads published rows from
   `catalog_items` (`kind=card`, and `kind=source` for watch sources; paginated with `Range` headers). Otherwise, or
   if Supabase fails or is empty, it uses `public/data/cards.json` and `scripts/watch/sources.json`.
2. **Picks today's cards (tiering).** Premium cards (tag `premium` or annual fee ≥ `dailyMinAnnualFeeUsd`, default
   $250) or sources with `"tier": "daily"` are checked every day; all others once a week on a fixed weekday derived
   from a hash of the card id. Issuer listings: `daily: true` ones every day, the rest weekly. CFPB: Mondays.
   `--all` ignores tiering. Typical run: ~50 cards, well under 15 Actions minutes.
3. **Fetches politely** (`fetch.ts`): robots.txt (and Crawl-delay) obeyed, one request at a time per host with ≥3 s
   between them, 20 s timeout, 2 retries with exponential backoff + jitter (Retry-After honoured, max 60 s),
   2 MB page limit (streamed), honest user agent `PerkPilotBot/1.0 (+https://perkpilot.app)`. Blocks (robots,
   401/403/451, 429 after retries) are reported and never worked around.
   **JavaScript pages:** sources with `"render": true` get a Playwright (Chromium) render, but only when the static
   page succeeded and looks empty (little text or no watch keywords). The workflow installs Chromium only when
   today's run needs it.
4. **Reads each page three independent ways** (`strategies.ts`, shared patterns in `parse.ts`):
   - **structured**: JSON-LD, `__NEXT_DATA__`, `window.__INITIAL_STATE__` and similar, `<script type="application/json">`,
     `data-*` attributes. Product objects named after another catalog card are skipped with everything inside.
   - **text**: regexes over the page text, plus the hand-written per-card `extractors` in `sources.json`. Every
     match is attributed: if the closest catalog card name before it (≤200 chars) is another card, it is dropped
     (issuer pages carry sibling-card blocks: a Sapphire Preferred page mentioning the Reserve never yields Reserve
     numbers).
   - **table**: `<table>` rows, `<dl>` pairs and "Annual fee" / "$95" label-value lines. In comparison tables only
     this card's column is read.
   - **cfpb** (annual fee only, when the CFPB file was loaded this run): see below.
   Fields: `annualFeeUsd`, `firstYearAnnualFeeWaived`, `foreignTxFeePct`, `signupBonus.amount/unit/spendUsd/months`,
   `earn.<category>` (only when the phrase maps to exactly one category; rotating/choice categories are skipped),
   `baseEarn`, named credits (value + period, matched to an existing benefit by name), and "0% intro APR" (not a
   catalog field: shown as an observation).
5. **Scores agreement** (`score.ts`):
   - **high**: ≥2 strategies agree, or a structured value attributed to this card by name;
   - **medium**: one non-structured strategy whose match sits next to this card's own name;
   - **low**: everything else with one value (unattributed matches; conflicts that only own-name matches resolve);
   - different values that cannot be resolved → **no suggestion**, listed under "conflicts".
   Only values that differ from the catalog become suggestions. `path` is the JSON path in the card
   (`["annualFeeUsd"]`, `["signupBonus","amount"]`, `["earn","2","multiplier"]`, `["benefits","3","valueUsd"]`).
   A card without a bonus gets one `["signupBonus"]` suggestion only when all four parts were read.
6. **Discovers new cards** (`discover.ts`, `issuers.json`): issuer listing pages → links matching `cardUrlPattern`
   (anchor text, aria-label, JSON-LD lists). Each is matched against catalog URLs, names and aliases (token Dice
   score, issuer words and "card/credit/visa/…" ignored): ≥0.8 known, 0.6–0.8 "maybe" (summary only), below that a
   **new card** suggestion with `path: []` and a minimal draft (name, issuer, URL, guessed network/reward type,
   placeholders for numbers, `confidence: "from-training-needs-check"`), always `low`. Accepting it creates a
   **draft** catalog item to complete before publishing.
7. **Freshness, in the run summary** (`watch_runs.summary`, also the GitHub step summary and the `card-watch-report`
   artifact): stale cards (`lastVerified` older than `staleAfterDays`, default 90), fetch failures per issuer,
   **"page changed, no value change"** (watched text near fee/bonus/credit keywords changed but every parsed value is
   the same as last time: look at the page), conflicts, observations (credits not in the catalog, intro APR…),
   discovery results, CFPB result and matching news headlines (Doctor of Credit feed).
8. **Sends** everything with `bot_submit(p_token, p_summary, p_proposals)` (≤500 per call; more are split). The
   database supersedes older open suggestions for the same field and skips exact duplicates. The bot also remembers
   (Actions cache) what it sent and does not repeat an identical suggestion for 14 days (`resendAfterDays`), so a
   rejected value does not come back every morning.

**Dry run:** without `PERKPILOT_BOT_TOKEN` (forks, local runs) or with `--dry-run`, nothing is sent; the report
(`.staging/watch-report.md`) and the exact payload (`.staging/watch-payload.json`) are written and the exit code is 0.

## Run it locally

```bash
npm run watch -- --dry-run --limit 10          # live pages, nothing sent
npm run watch -- --offline                      # fixtures only (scripts/watch/fixtures), no network
npm run watch -- --dry-run --card amex-gold     # one card
npm run watch -- --dry-run --all --no-news      # everything today
```
Other options: `--no-discover`, `--no-cfpb`, `--no-render`, `--today YYYY-MM-DD`, `--out <dir>`, `--cache <dir>`.
Page snapshots and the "already sent" memory are in `.staging/card-watch-cache/state.json` (git-ignored; in CI it
lives in the Actions cache).

## The bot token (one time)

1. In the app, sign in as admin (2FA), open **Admin → Settings → Bot tokens**, create a token labelled e.g.
   "GitHub card watch". The raw token is shown **once**; only its SHA-256 is stored.
2. In GitHub: repo **Settings → Secrets and variables → Actions → New repository secret**, name
   `PERKPILOT_BOT_TOKEN`, paste the token.
3. Make sure the repository **variables** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` exist (same values as the
   site build; the anon key is public by design).
4. Run **Actions → Card watch → Run workflow** once (optionally "all"). Suggestions appear under Admin → Suggestions;
   the run under Admin → Overview ("last bot run").
To rotate: create a new token, update the secret, revoke the old token in the app.

## Add or fix a card source

In the app: **Admin → Sources** (or `scripts/watch/sources.json` when Supabase is not used), item id = card id:
```json
{ "urls": ["https://issuer.example/cards/x"], "aliases": ["Short Name"], "render": false, "tier": "weekly",
  "extractors": { "annualFeeUsd": { "pattern": "\\$(\\d{2,3}) annual fee" } } }
```
- `urls`: official issuer pages only, https.
- `aliases`: other names the card goes by; they make attribution and news matching work.
- `render: true` only if the page is empty without JavaScript (the report says "no watched text found … set render").
- `tier`: `daily` / `weekly` overrides the default.
- `extractors` (optional): extra card-specific regexes, exactly one capture group, fields `annualFeeUsd`,
  `signupBonus.amount`, `signupBonus.spendUsd`, `benefits.<benefitId>`. The generic patterns cover most pages.
The `global` source row holds `global` (politeness: `userAgent`, `minDelayMsPerHost`, `timeoutMs`, `retries`,
`maxBytesPerPage`, `staleAfterDays`, `dailyMinAnnualFeeUsd`, `resendAfterDays`) and `watchKeywords`.

## Add an issuer for new-card discovery

`scripts/watch/issuers.json`:
```json
{ "id": "example", "name": "Example Bank", "idPrefix": "example", "daily": false, "render": false,
  "listingUrls": ["https://www.example.com/credit-cards/"],
  "cardUrlPattern": "^https://www\\.example\\.com/credit-cards/[a-z0-9-]+/?$", "skipSlugs": ["compare"] }
```
Make `cardUrlPattern` match card detail pages only (absolute URL, query strings are removed first). Test with
`npm run watch -- --dry-run --all --no-cfpb --no-news` and read the "Discovery" section. `verified` notes how the listing URL was checked: on 2026-12-09 the build sandbox could not
open issuer sites, so URLs were confirmed by web search (`search`), by analogy with catalog card URLs (`catalog`),
or are best guesses (`guess`: Barclays, Synchrony). The first CI run's "fetch failures by issuer" shows which need
fixing.

## CFPB cross-check (public domain)

The CFPB **Terms of Credit Card Plans (TCCP)** survey is published twice a year as downloadable data on
<https://www.consumerfinance.gov/data-research/credit-card-data/terms-credit-card-plans-survey/>. As a work of the
US government it is in the public domain (17 U.S.C. §105); credit "Source: CFPB" when showing it. The watcher finds
the newest `.csv` link on that page (or uses `cfpb.csvUrl` in `issuers.json` if set), reads institution / product /
annual fee columns by loose header matching, and:
- adds the survey's annual fee as a 4th strategy (`cfpb`) for matching cards (same issuer, product name Dice ≥ 0.8),
  so a page value confirmed by the survey becomes `high`; survey data can lag up to 6 months;
- lists survey products of our issuers that match no catalog card (summary only; many are store/secured cards).
The exact CSV URL could not be verified from the build sandbox. If the run summary says "no CSV link found", open the
survey page, copy the CSV link into `cfpb.csvUrl`, or treat it as a manual check twice a year. (Mirrors: data.gov
catalog "terms-of-credit-card-plans-tccp-survey"; the old interactive "Explore credit cards" tool is retired.)

## Not done on purpose

- No AI, no scraping services, no logins, no bypassing blocks or CAPTCHAs.
- No automatic edits: the owner decides every change. `lastVerified` is set by the owner when editing a card.
- The old `data-watch/` folder (committed snapshots, seen news) is no longer used; it can be deleted.
