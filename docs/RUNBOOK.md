# Runbook

- **Weekly PR looks wrong**: check `report.md` in the PR body. Close it, or edit `public/data` in the branch. Never merge without checking values against cited sources.
- **Source blocked / 403 / robots disallow**: appears under "Skipped / failed". Do not bypass; replace with another official URL in `scripts/sources.json` or maintain the card manually.
- **Source page changed layout**: extraction omits unsure fields, so values stay as before; update the URL or edit manually.
- **LLM output rejected**: report shows `rejected (...)`; card unchanged. Re-run with `--card <id>`; if persistent, tweak sources.
- **Stale cards**: listed in report (>90 days unverified). Re-run for them or verify manually and bump `lastVerified`.
- **Workflow cannot open PR**: enable "Allow GitHub Actions to create and approve pull requests" in repo Actions settings.
- **Missing/invalid API key**: pipeline falls back to fixtures and `--write` refuses. Rotate the `ANTHROPIC_API_KEY` secret in repo settings.
- **Deploy failed**: check `validate:data`/tests in the run log; Pages source must be "GitHub Actions". DNS/HTTPS issues: see README.
- **Rollback**: revert the merge commit on main; deploy reruns.
- **Local dry run**: `npm run update:data` (fixtures) or with key, `npm run update:data -- --card <id>`.
