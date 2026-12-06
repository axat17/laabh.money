# Runbook

- **Card-watch PR looks wrong**: the PR body is the report. Close it, or fix `public/data` in the `bot/card-watch` branch. Never merge without checking each changed value on the linked issuer page.
- **Bad auto-update** (regex matched the wrong number): revert that value in the PR branch, then tighten the extractor in `scripts/watch/sources.json` (more surrounding words, `urls`, `min`/`max`) or remove it.
- **Extractor "no match" / "ambiguous"**: no data was changed. The page wording changed or another product is advertised on the page. Update the regex or leave it; the card falls back to human review.
- **Source blocked (robots disallow, 401/403/429)**: listed under "Fetch failures" and in the pinned issue. Do not bypass. Use another official issuer URL in `sources.json`, or maintain the card by hand (news feeds still cover it).
- **"no watched text found"**: the page is rendered by JavaScript or was redesigned; the plain HTML has no fee/credit text. Find a server-rendered official page (e.g. terms/rates page) or maintain manually.
- **Noisy page changes every day**: something dynamic slipped through normalization. Add a rule to `normalizeText` in `scripts/watch/text.ts` with a test, or narrow `watchKeywords`.
- **Stale cards**: listed in the report (>90 days since `lastVerified`). Verify manually and bump `lastVerified`/`confidence` in a PR.
- **News item irrelevant**: ignore; it is recorded in `data-watch/seen-news.json` when the PR is merged. Fix overly broad `aliases` in `sources.json`.
- **Workflow cannot open PR/issue**: Settings > Actions > General: "Read and write" permissions and "Allow GitHub Actions to create and approve pull requests". Issue pinning failing only logs a warning.
- **CI did not run on the bot PR**: expected for `GITHUB_TOKEN` PRs; close/reopen the PR or push a commit.
- **Deploy failed**: check `validate:data`/tests in the run log; Pages source must be "GitHub Actions". DNS/HTTPS issues: see README.
- **Rollback**: revert the merge commit on main; deploy reruns.
- **Local run**: `npm run watch -- --offline` (fixtures, no network) or `npm run watch -- --card <id>` (live dry run; add `--write` to update snapshots/data locally).
