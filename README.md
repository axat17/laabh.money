# Laabh

Free, static credit-card rewards optimizer for US cardholders: track benefits, pick the best card per purchase, plan points. Live at https://laabh.money.

## Privacy principles
- No accounts, no backend, no cookies, no analytics, no third-party requests.
- Your wallet lives only in your browser (and in exports/links you create yourself).
- Card data is public facts only, each with a source URL and a confidence flag.

## Local development
```
npm ci
npm run dev            # vite dev server
npm test               # vitest
npm run validate:data  # schema + semantic checks on public/data
npm run build
```

## Data update flow
`npm run update:data` fetches the pages listed in `scripts/sources.json` (robots.txt respected, 5 s per-host delay, UA `LaabhBot (+https://laabh.money)`), asks Claude to extract facts as JSON, validates against `src/lib/schema.ts`, and writes candidates plus `report.md` (field-level diff, stale cards) to `.staging/data`. It is a dry run by default; `--write` updates `public/data`. Without `ANTHROPIC_API_KEY` it runs offline on fixtures. Options: `--card <id>` (repeatable), `--offline`, `--data`, `--staging`.

The weekly `update-data` workflow runs with `--write` and opens a PR (branch `bot/data-update`) containing the report. Humans review every value against its source; nothing is auto-published. A card is `verified` only when an issuer source was fetched and cited.

## Deploy: GitHub Pages + laabh.money
1. Repo Settings > Pages > Source: **GitHub Actions**. Merging to `main` runs `deploy.yml`.
2. Pages > Custom domain: `laabh.money` (the committed `public/CNAME` does this too); enable "Enforce HTTPS" once the certificate is issued.
3. DNS at your registrar:
   - apex `laabh.money`: `A` records to `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `www`: `CNAME` to `<github-user>.github.io`

## API key secret
Settings > Secrets and variables > Actions > New repository secret: `ANTHROPIC_API_KEY`. Also enable Settings > Actions > General > "Allow GitHub Actions to create and approve pull requests".

## Adding a card
1. Add `"<card-id>": [{ "url": "<official issuer page>", "kind": "issuer" }, ...]` under `cards` in `scripts/sources.json` (aggregators as `"kind": "aggregator"` are cross-checks only).
2. Run the update workflow (Actions > Update data > Run workflow, card id optional) or `npm run update:data -- --card <id>`.
3. Review the PR: every field must match the cited source. New cards need all required schema fields; incomplete LLM output is rejected and listed in the report.

## Contributing and error reports
Use the "Report an error" link on any card (prefilled GitHub issue with card id and field) or open an issue. Fixes to data: PR editing `public/data/*.json` with a source URL; CI runs tsc, tests and `validate:data`. Do not copy marketing prose; facts only.
