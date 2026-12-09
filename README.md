# PerkPilot — right card, every time

Know which card to use. Never waste a perk. Free credit-card helper for US cardholders: pick the best card for every
purchase, and get reminded about the free money your cards give you. Live at https://perkpilot.app
(formerly "Laabh"; the GitHub repo keeps its old name).

## What it does
- **Which card?** Tap what you're buying (or a store), optionally type the amount: "$250 → Card A $5.00, Card B $3.75".
- **Free money** tracker with reminders, lanes (every month / 3 months / twice a year / once a year) and a "You used $410 of $1,200" bar on Home, Free money and each card.
- **Today** on Home (credits ending soon, best card for everyday things, one tip) and a friendly **card score** from 0 to 100.
- More tools: **Is my card worth it?**, **More you can get**, **Subscriptions** (which card pays for Netflix, Walmart+, Uber One…), **Month & year report** (print or save as PDF), welcome bonus tracker, planner, compare, trip, points.
- All math runs on your device with free, public card data. See `docs/V5-FEATURES.md` for what is built and what is planned.

## Privacy principles
- No account needed. Optional sign-in (email + password) only syncs your cards between devices; nothing else is stored.
- No cookies, no ads, no third-party requests (fonts are self-hosted).
- Your wallet lives only in your browser (and in exports/links you create yourself).
- Card data is public facts only, each with a source URL and a confidence flag.

## Local development
```
npm ci
npm run dev                  # vite dev server
npm test                     # vitest (offline)
npm run validate:data        # schema + semantic checks on public/data
npm run watch -- --offline   # card watch on saved fixtures, no network
npm run build
npm run e2e                  # build + browser checks (needs: npx playwright install chromium)
```

## Setup (no secrets needed)
PerkPilot uses no AI service, no API keys and no paid services. Everything runs on GitHub's free tier.
1. **Actions**: Settings > Actions > General: allow actions, "Workflow permissions" **Read and write**, and tick **Allow GitHub Actions to create and approve pull requests** (needed for the card-watch PR).
2. **Pages**: Settings > Pages > Source: **GitHub Actions**. Merging to `main` runs `deploy.yml`.
3. **Custom domain**: Pages > Custom domain `perkpilot.app` (the committed `public/CNAME` does this too); enable "Enforce HTTPS" once the certificate is issued.
4. **DNS** at your registrar:
   - apex `perkpilot.app`: `A` records to `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `www`: `CNAME` to `<github-user>.github.io`

## Cost: zero, regardless of traffic
The site is static files on GitHub Pages. Visitors' browsers only download those files: **a visit never triggers a fetch of an issuer page, a feed or any API**. The only automated fetching is the card-watch job below. It runs once a day on a GitHub-hosted runner (free for public repos; a few minutes a day otherwise) and makes about 50 polite requests in total, whether the site has 0 or 1 million visitors.

## Card watch (how data stays fresh)
`.github/workflows/card-watch.yml` runs daily at 11:17 UTC and on demand (Actions > Card watch > Run workflow, optional card id). It runs `npm run watch -- --write`:
1. **Fetch** each card's official issuer pages listed in `scripts/watch/sources.json`, politely: robots.txt respected, at most 1 request per 3 s per host, timeouts and retries, honest user agent `PerkPilotBot/1.0 (+https://perkpilot.app)`. Pages that block bots are reported, never worked around.
2. **Watch text**: HTML to text, cut short windows around `watchKeywords` (annual fee, credit, points, bonus, ...), normalize away noise (dates, times, tracking parameters, session tokens), hash each window and compare with the previous snapshot in `data-watch/snapshots/<card>.json` (small text files committed to the repo). Changes are shown as a word diff.
3. **Extractors**: simple regexes for a few numbers per card (`annualFeeUsd`, `signupBonus.amount`, `signupBonus.spendUsd`, `benefits.<id>`). Every match is attributed to a card: if the nearest catalog card name in the ~200 characters before it (card names from `cards.json` plus `aliases` in `sources.json`, longest name wins) is a *different* card, the match is skipped (issuer pages carry comparison blocks for sibling cards); matches next to the card's own name are preferred. They fail closed: zero matches or two different numbers means "unknown", never a guess.
4. **News**: public RSS/Atom feeds in `scripts/watch/feeds.json` (Doctor of Credit; only feeds whose robots.txt allows us). Item titles are matched to card names/aliases; reported items go to `data-watch/seen-news.json` so they are not repeated.
5. **Report**: `.staging/watch-report.md` lists page changes, extractor disagreements (current vs found value + URL), undecided extractors, fetch failures/blocks, stale cards (`lastVerified` > 90 days) and news matches.

**Auto-update policy.** The bot changes only `annualFeeUsd` in `public/data/cards.json`, and only when its extractor found exactly one unambiguous value attributed to that card on its issuer page and it differs from the stored value. Signup bonus and benefit amounts are never written: differing values are listed as **proposed** rows for a human. It only touches fields that already exist (it never adds or deletes benefits, never changes `confidence`). `lastVerified` is set to today only for `verified` cards whose extractors all matched with no proposed difference left (when something was written, otherwise at most every 30 days). Everything else is for a human. Even these updates land via a **pull request** (branch `bot/card-watch`, label `data-review`); nothing is pushed to `main`.

**Reviewing a card-watch PR.** The PR body is the report.
- "Extractor disagreements": open the linked issuer page and confirm each number. **applied** rows (annual fee) are in the PR; **proposed** rows (bonus, benefits) are not: edit them by hand if right, and for a bonus also update `estValueUsd`/`note`.
- "Page changes": no action unless the diff shows a fee, credit or bonus change worth recording; then edit `public/data/cards.json` in the PR branch.
- Merging stores the new snapshots, so the same change is not reported again. Close the PR to skip a run (it will be re-reported next day).
- PRs opened with `GITHUB_TOKEN` do not start CI by themselves; close and reopen the PR (or push a commit to it) to run CI before merging.
- When there are news matches, blocks or undecided extractors (or a step failed), the job also updates a single pinned issue, **"Card watch: needs a human look"**, with the same report. The report is always in the run's summary page too.
- The PR step needs **Settings → Actions → General → Workflow permissions → "Allow GitHub Actions to create and approve pull requests"**. If that is off, the step fails without stopping the job and the issue/summary say so.

**Adding or fixing an extractor.** In `scripts/watch/sources.json`, under the card id, add `"extractors": { "<field>": { "pattern": "<regex>" } }`. The regex is case-insensitive, runs on the page text with whitespace collapsed and ®/™ removed, and must have exactly one capture group holding the number, e.g. `"\\$(\\d{2,3}) annual fee"`. Optional: `urls` (only these pages), `valueMap` (e.g. `{"no": 0}` for "No annual fee"), `min`/`max`. Make it specific enough that other cards advertised on the same page cannot match (attribution skips matches next to another card's name; if two values remain, the extractor just reports "ambiguous"). Run `npm test` (it checks every pattern has one capture group).

## Adding a card
1. Add the card to `public/data/cards.json` (all schema fields, sources, `confidence`); run `npm run validate:data`.
2. Add `"<card-id>": { "urls": ["<official issuer page>"], "aliases": ["<short name>"] }` to `scripts/watch/sources.json`, plus extractors if you want automatic number checks.
3. The next card-watch run stores a baseline snapshot (reported as "new baseline").

## Contributing and error reports
Use the "Report an error" link on any card (prefilled GitHub issue with card id and field) or open an issue. Fixes to data: PR editing `public/data/*.json` with a source URL; CI runs tsc, tests and `validate:data`. Do not copy marketing prose; facts only.

## Screenshots

<p><img src="docs/screenshots/v6-home-cards-mobile.png" width="240" alt="Home with cards"> <img src="docs/screenshots/v6-which-card-answer-mobile.png" width="240" alt="Which card answer"> <img src="docs/screenshots/v6-free-money-mobile.png" width="240" alt="Free money"></p>
