# Architecture

- **Frontend**: static React (Vite, HashRouter) in `src/`; reads `public/data/*.json` (contract: `src/lib/schema.ts`). Wallet state in browser storage only. Served by GitHub Pages; visitors never cause any server-side work or outbound fetch, so running cost is zero at any traffic level.
- **Data**: `public/data/{cards,categories,merchants,currencies,meta}.json`, committed to git, reviewed via PR, checked by `scripts/validate-data.ts` (`validateAll`).
- **Card watch** (`scripts/watch/`, rule-based, no AI, no secrets):
  - `sources.json`: per card issuer URLs, news aliases, optional regex `extractors`; global politeness settings and `watchKeywords`. `feeds.json`: public RSS/Atom feeds.
  - `../lib/fetcher.ts` (robots.txt, 1 req / 3 s per host, crawl-delay, timeout, retry, `PerkPilotBot/1.0 (+https://perkpilot.app)`; blocks reported as `blocked`, never bypassed) -> `../lib/html.ts` (HTML to text).
  - `text.ts`: `normalizeText` (drops dates, times, tracking params, tokens), `keywordWindows`, `wordDiff`. `snapshot.ts`: per-window hashes vs `data-watch/snapshots/<card>.json`.
  - `extract.ts`: fail-closed regex extractors (exactly one distinct in-range value, else `unknown`). `policy.ts`: the only code that edits card data (unambiguous differing values on existing fields; `lastVerified` only if all extractors matched; never adds/deletes benefits or changes `confidence`).
  - `rss.ts`: tiny RSS/Atom parser + title matching (more specific alias wins); `data-watch/seen-news.json` avoids repeats.
  - `report.ts` -> `.staging/watch-report.md`, `watch-pr-body.md`, `watch-summary.json`; `run.ts` orchestrates (`--write`, `--offline` fixtures, `--card`, `--no-news`). Candidate data is validated with `validateAll` before it is written.
- **CI/CD**: `ci.yml` (PRs: tsc, vitest, validate, e2e), `deploy.yml` (main: test, validate, e2e/build, Pages), `card-watch.yml` (daily 11:17 UTC + manual: watch --write, validate, PR on `bot/card-watch` labelled `data-review`, and a single pinned "Card watch: needs a human look" issue when something needs attention; only `GITHUB_TOKEN` with contents/pull-requests/issues write; never pushes to main).
