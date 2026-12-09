# Hosting PerkPilot on Cloudflare Pages (private GitHub repo)

Why: GitHub Pages only serves **public** repos on the free plan. Cloudflare Pages is free,
works with a private repo, has unlimited bandwidth, free HTTPS, and is where our Cloudflare
Web Analytics already lives. Visitors never see GitHub.

## 1. Move perkpilot.app's DNS to Cloudflare (free)
1. dash.cloudflare.com → **Add a domain** → `perkpilot.app` → **Free** plan.
2. Cloudflare lists two nameservers (e.g. `xxx.ns.cloudflare.com`).
3. Squarespace → Domains → perkpilot.app → **DNS** → **Nameservers** → *Use custom nameservers* →
   paste the two Cloudflare nameservers → Save. (This replaces the A/CNAME records approach.)
4. Wait for Cloudflare's "Your domain is now active" email (minutes to a few hours).

## 2. Create the Pages project
1. Cloudflare → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → authorise
   GitHub → choose only `axat17/laabh.money` (works while private).
2. Production branch: `main`. Framework preset: **None**.
3. Build command: `npm run build` · Build output directory: `dist`.
4. Environment variables (Production *and* Preview):
   - `NODE_VERSION` = `22`
   - `VITE_SUPABASE_URL` = (same value as the GitHub variable)
   - `VITE_SUPABASE_ANON_KEY` = (same value; this key is public by design)
   - `VITE_CF_ANALYTICS_TOKEN` = (from Web Analytics, optional)
   - `SITE_URL` = `https://perkpilot.app`
5. **Save and Deploy**. You get a `*.pages.dev` address to check.
6. Optional: Settings → Builds → **Preview deployments: None** (only `main` goes live).

## 3. Attach the domain
Pages project → **Custom domains** → add `perkpilot.app` → Activate, then add
`www.perkpilot.app` too. Cloudflare creates the DNS records and the HTTPS certificate itself.
Then: **SSL/TLS → Edge Certificates → Always Use HTTPS = On**.

To send `www` to the bare domain: **Rules → Redirect Rules → Create** → template
"Redirect from WWW to root".

## 4. Then make the repo private
GitHub → repo → Settings → General → Danger Zone → **Change visibility → Private**.
- GitHub Pages switches off by itself (fine — Cloudflare now serves the site).
- Remove the old Pages custom domain if GitHub still shows it.
- Private repos get 2,000 free Actions minutes/month; our CI + daily card watch fit.
- The MIT `LICENSE` stays; the app just isn't published as open source any more.

## 5. Supabase
Auth → URL Configuration: Site URL `https://perkpilot.app`. Redirect URLs:
`https://perkpilot.app/**`, `https://www.perkpilot.app/**`, `http://localhost:5173/**`
(add your exact `https://<project>.pages.dev/**` only if you test sign-in there).

## Security headers
`public/_headers` sets HSTS, nosniff, frame-deny, no-referrer and a tight Permissions-Policy
(location allowed only for the opt-in "Stores near me").
