# Hosting on GitHub with a PRIVATE repo

`.github/workflows/deploy.yml` supports two modes. Pick one, then make the repo private.
Deploys run on every push to `main`, daily at 12:43 UTC, and when you press **Publish** in Admin.

## Mode A — GitHub Pro ($4/month), simplest
1. github.com → profile picture → Settings → Billing and plans → **Upgrade to Pro**.
2. Repo → Settings → Pages → Source: **GitHub Actions**; Custom domain `perkpilot.app`; Enforce HTTPS.
3. Squarespace DNS: A records `@` → 185.199.108.153 / .109.153 / .110.153 / .111.153,
   CNAME `www` → `axat17.github.io`.
4. Repo → Settings → General → Change visibility → **Private**. Pages keeps working on Pro.

## Mode B — free (two repos)
1. Create a new **public** repo, e.g. `axat17/perkpilot-site` (empty, no README needed).
2. Make a deploy key: on your computer run
   `ssh-keygen -t ed25519 -C perkpilot-deploy -f perkpilot_deploy -N ""`
   - `perkpilot-site` → Settings → Deploy keys → Add → paste `perkpilot_deploy.pub`, tick **Allow write access**.
   - `laabh.money` → Settings → Secrets and variables → Actions → **Secrets** → `SITE_DEPLOY_KEY` =
     contents of `perkpilot_deploy` (the private file). Then delete both files from your computer.
   - `laabh.money` → … → **Variables** → `SITE_REPO` = `axat17/perkpilot-site`.
3. Run **Actions → Deploy → Run workflow** once; it creates the `gh-pages` branch in `perkpilot-site`.
4. `perkpilot-site` → Settings → Pages → Source: **Deploy from a branch** → `gh-pages` / root;
   Custom domain `perkpilot.app`; Enforce HTTPS.
5. In `laabh.money` → Settings → Pages: remove the custom domain / unpublish (the site now lives in
   `perkpilot-site`). DNS records are the same as Mode A.
6. Make `laabh.money` **Private**. Only built files (what every browser downloads anyway) are public.

## In-app Publish button (both modes)
Create a fine-grained token: github.com → Settings → Developer settings → Fine-grained tokens →
Generate → Repository access: **only `laabh.money`** → Permissions: **Contents: Read and write**
(needed by GitHub's dispatch API) → expiry 1 year. Paste it in **Admin → Settings → Publishing**.
It is stored write-only in the database; nobody can read it back. Rotate it yearly.
Without a token, catalog edits still go live at the daily rebuild.

## Actions minutes
Private repos: 2,000 min/month free (3,000 on Pro). Deploy ≈ 6 min with e2e (push) or ≈ 2 min
(daily/publish rebuild); card watch ≈ 5–15 min/day. Comfortably inside the limit.
