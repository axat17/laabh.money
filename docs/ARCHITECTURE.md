# Architecture

- **Frontend**: static React (Vite, HashRouter) in `src/`; reads `public/data/*.json` (contract: `src/lib/schema.ts`). Wallet state in browser storage only.
- **Data**: `public/data/{cards,categories,merchants,currencies,meta}.json`, committed to git, reviewed via PR.
- **Pipeline** (`scripts/`): `sources.json` (per-card issuer/aggregator URLs + global politeness rules) -> `lib/fetcher.ts` (robots, rate limit, retry, timeout) -> `lib/html.ts` (HTML to text) -> `lib/extract.ts` (Claude `claude-sonnet-5-5`, JSON, zod-validated partial Card) -> `lib/merge.ts` (patch existing card, confidence/lastVerified rules) -> `validateAll` -> `lib/diff.ts` (report) -> `.staging/data`; `--write` copies cards+meta into `public/data`.
- **Trust rules**: LLM output is never trusted unvalidated; omitted/null fields keep existing values; `verified` requires a fetched and cited issuer source; unverified cards older than 90 days are reported stale.
- **CI/CD**: `ci.yml` (PRs: tsc, vitest, validate), `deploy.yml` (main: test, validate, build, Pages), `update-data.yml` (weekly/manual: pipeline then PR; never pushes to main).
