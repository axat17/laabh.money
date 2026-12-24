# PerkPilot admin & live catalog

Goal: the owner manages everything from inside the app (`#/admin`) and never has to open the
Supabase dashboard. Visitors still get a fast, free static site — they never query the database.

## Who is admin
- Admin = a normal PerkPilot account (email + password) **with 2FA turned on**, whose user id is in
  `public.admins`. Every admin check runs in Postgres (`public.is_admin()` requires `aal2`).
- There is deliberately **no hard-coded admin id/password in the app**: anything shipped in a static
  site is readable by anyone. Hidden URLs are not security; RLS is.
- First admin is added once by SQL (`insert into public.admins(user_id) values ('<uuid>')`) after
  the owner signs up and enables 2FA. After that, admins manage everything in the app.

## Data flow
```
 card-watch bot (GitHub Actions, daily)  --bot_submit(token)-->  proposals (open)
 feedback form (visitors)                --insert------------->  feedback (new)
 admin in #/admin  -- accept/reject --> catalog_items (draft/published) --trigger--> catalog_history
 admin "Publish"   -- admin_publish() --> pg_net POST GitHub repository_dispatch (or Cloudflare hook) --> build
 build (Actions)   -- scripts/catalog/pull.ts reads published rows (anon, RLS) --> public/data/*.json
                      (falls back to the committed JSON if Supabase is unreachable or empty)
```

## Tables (all RLS)
| table | public | admin |
|---|---|---|
| catalog_items(kind, id, data, status, version) | read `published` | full CRUD |
| catalog_history | – | read (audit log via trigger) |
| proposals | – | read / decide (`admin_decide_proposal`) |
| watch_runs | – | read |
| feedback | insert only | read / mark done / spam / delete |
| admins, bot_tokens, app_settings | – | – (RPC only) |

## RPCs (each re-checks `is_admin()`)
`admin_status()`, `admin_decide_proposal(id, accept, value?, note?)`, `admin_publish()`,
`admin_set_deploy_hook(url)`, `admin_set_github_publish(repo, token)`, `admin_create_bot_token(label)` (raw token shown once),
`admin_list_bot_tokens()`, `admin_revoke_bot_token(id)`. Bot: `bot_submit(token, summary, proposals)`.

## Admin screens (`#/admin`, only rendered when `admin_status()` succeeds)
1. **Overview** — counts (open suggestions, new feedback, drafts, last bot run, last publish),
   big **Publish site** button.
2. **Suggestions** — bot proposals: card, field, current → proposed, evidence snippet, source
   link, confidence; Accept / Edit & accept / Reject; bulk reject.
3. **Cards / Currencies / Stores / Sources** — table with search + filters (issuer, status,
   last verified, stale > 90 days); create, edit (form for common fields + JSON editor for the rest,
   validated with the same zod schema as the site), duplicate, archive, delete, change history
   with diff and "restore this version".
4. **Feedback** — inbox, mark done / spam, delete, "open the card".
5. **Settings** — Cloudflare deploy hook (write-only), bot tokens (create/revoke), list admins,
   "Import starting data" (one-time upsert of the bundled JSON into catalog_items).

Seed SQL for CLI users: supabase/migrations/20261209000400_seed_catalog.sql.

Hosting with a private repo: docs/HOSTING-GITHUB-PRIVATE.md (GitHub) or docs/HOSTING-CLOUDFLARE.md.

## Brand-only bonuses, bot guards and publishing (Dec 2026)

- A bonus that counts at one brand only ("Delta purchases") must have `earn[].brand` (ids in `src/lib/brands.ts`). It never
  counts for the whole kind of shopping. `npm run validate:data` rejects a bonus on "other" without a brand.
- The card watch no longer suggests readings that are usually misread pages ($0 fee on a paid card, yearly total as a monthly
  amount, "total points" rates, one bonus on 3+ cards of a bank). They are listed in the run summary instead (`implausible`,
  `dropBoilerplate` in `scripts/watch/score.ts`).
- At build time a published card replaces the committed one only if its `lastVerified` is the same or newer. When you edit a
  card in the admin page, update its "last checked" date.
