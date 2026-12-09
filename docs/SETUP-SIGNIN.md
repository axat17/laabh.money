# Setting up sign-in and sync (owner guide)

PerkPilot works without an account. Sign-in is optional: it lets someone keep the same wallet on their phone and computer.
It uses **Supabase** (free tier): email + password, email verification, password reset by email, and optional
two-step sign-in with an authenticator app.

Until you finish these steps, the website keeps working exactly as today (local only, no sign-in buttons).

**What we store:** one row per account with the wallet (card ids, card months, ticked free money, balances, settings).
Supabase Auth stores the email address (needed to send verification and reset emails) and a **bcrypt hash** of the password.
PerkPilot never sees, logs or stores passwords. No names, no spending, no location, no analytics.

You do steps 1–4 once. Most of the work is done by a GitHub workflow.

---

## 1. Create the Supabase project (≈3 minutes)

1. Go to <https://supabase.com> → **Start your project** → **Continue with GitHub** (sign in as `axat17`).
2. **New project**
   - Organization: your personal one (Free plan).
   - Name: `perkpilot`
   - Database password: click **Generate a password** and save it in your password manager (needed only for step 2, optional secret).
   - Region: **East US (North Virginia)** (or the closest to most users).
   - Click **Create new project** and wait about 2 minutes.
3. Note two things from **Project Settings → General / API** (or **Connect** button at the top):
   - **Project ref** — the 20 letters in the URL `https://supabase.com/dashboard/project/<ref>`.
   - **Project URL** — `https://<ref>.supabase.co`
   - **anon public key** — under **Project Settings → API Keys** (the "anon" / "publishable" key — *not* the `service_role` / secret key).

## 2. Create a personal access token (for the set-up workflow)

1. Supabase dashboard → your avatar (bottom left) → **Account preferences** → **Access Tokens**
   (direct link: <https://supabase.com/dashboard/account/tokens>).
2. **Generate new token** → name `perkpilot-github-setup` → expiry 30 days is fine (only needed when you run the workflow) → **Generate**.
3. Copy it now (it is shown once).

## 3. Add secrets and variables in GitHub

Go to <https://github.com/axat17/laabh.money> → **Settings** → **Secrets and variables** → **Actions**.

**Secrets** tab → **New repository secret** (these stay hidden):

| Name | Value |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | the token from step 2 |
| `SUPABASE_PROJECT_REF` | the project ref from step 1 |
| `SUPABASE_DB_PASSWORD` | (optional) the database password from step 1 |

**Variables** tab → **New repository variable** (these are public by design — the anon key only works through the row-level security rules):

| Name | Value |
|---|---|
| `VITE_SUPABASE_URL` | `https://<ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | the anon public key |

## 4. Run the "Supabase setup" workflow

1. GitHub → **Actions** → **Supabase setup** (left list) → **Run workflow** → **Run workflow**.
2. Wait for the green tick (≈1 minute). It:
   - applies the database schema (`supabase/migrations/…_wallets.sql`, same as `supabase/schema.sql`): the `wallets`
     table, row-level security (each person can only touch their own row; if they turned on 2FA, only after the code),
     the server-side `updated_at`, and `delete_my_account()`;
   - configures Auth through the Supabase Management API and **reads it back to verify**:
     - Site URL `https://perkpilot.app`; allowed redirect URLs `https://perkpilot.app/**`, `https://www.perkpilot.app/**`, `https://axat17.github.io/laabh.money/**`, `http://localhost:5173/**`, `http://localhost:4173/**`
     - email + password on, **email must be confirmed** before sign-in, every other provider (Google, Apple, phone, anonymous…) off
     - password rules: at least **12 characters** with small and capital letters, a number and a symbol (the app checks the same, plus a list of common passwords)
     - authenticator-app 2FA (TOTP) available
     - email links valid for 1 hour; plain-language email templates (confirm email, reset password, change email, "your password was changed")
3. If it fails, the log says exactly what is wrong (missing secret, expired token, unknown setting). Fix and run again — it is safe to re-run.
4. Re-run the **Deploy** workflow (or push to `main`) so the site is rebuilt with the two variables. Sign-in now appears.

You can delete the access token afterwards (Account → Access Tokens → Revoke) and create a new one if you ever need to re-run.

## 5. Set up email sending (custom SMTP) — required

Supabase's built-in email sender is for testing only: it sends very few emails per hour and only to members of your
Supabase team. Real users need your own SMTP. **Resend** is free for 3,000 emails/month (100/day).

1. Sign up at <https://resend.com> (GitHub login is fine).
2. **Domains → Add domain** → `perkpilot.app` → region `us-east-1`.
3. Resend shows DNS records (an MX + TXT for `send.perkpilot.app`, a DKIM TXT `resend._domainkey`, optionally DMARC).
   Add them where the `perkpilot.app` DNS is managed (the same place the GitHub Pages records are). Click **Verify** — usually a few minutes.
4. **API Keys → Create API key** → name `supabase-smtp`, permission **Sending access**, domain `perkpilot.app` → copy the key.
5. Supabase dashboard → **Authentication → Emails → SMTP Settings** (older dashboards: Project Settings → Authentication → SMTP) → **Enable custom SMTP**:

   | Field | Value |
   |---|---|
   | Sender email | `no-reply@perkpilot.app` |
   | Sender name | `PerkPilot` |
   | Host | `smtp.resend.com` |
   | Port | `465` (or `587`) |
   | Username | `resend` |
   | Password | the Resend API key |
   | Minimum interval between emails | `60` seconds |

   Save. The key is entered **only** in Supabase — never put it in the repo or in GitHub.
6. **Authentication → Rate limits**: set "emails per hour" to e.g. `100` (matches Resend's daily cap comfortably).

Alternative: **Brevo** free (300 emails/day): host `smtp-relay.brevo.com`, port `587`, username = your Brevo SMTP login, password = an SMTP key from Brevo → SMTP & API. Verify the `perkpilot.app` domain there too.

## 6. Test it

1. Open <https://perkpilot.app> → More → Account → **Create account** with a real email and a strong password.
2. Open the email "Confirm your email for PerkPilot" → button → you land on the site, confirmed and signed in.
3. Add a card. Open the site in another browser, sign in → the card appears.
4. Try **Forgot password** → email → choose a new password.
5. Optional: **Two-step sign-in** → scan the QR code with Google Authenticator / 1Password / Authy → enter the code.
6. **Delete my account** removes the account and the synced wallet (the copy on the device stays until "Delete all data").

## Free tier: limits and pausing

- Free plan: 2 projects, 500 MB database (a wallet is a few KB → hundreds of thousands of users), 50,000 monthly active users, 5 GB egress.
- **A free project is paused after 7 days without any API activity.** While paused, sign-in/sync fail gracefully
  (the app keeps working locally and shows "offline"). Restore it from the dashboard (**Restore project**); data is kept.
  Any real usage keeps it awake. If that becomes a problem, upgrade to Pro ($25/month), which also unlocks
  "leaked password protection" (HaveIBeenPwned check).
- Email volume is limited by your SMTP provider (Resend free: 100/day).

## How the email links work (for maintainers)

- Links go to `https://perkpilot.app/#/account/verified` or `#/account/reset` (or the same path on the GitHub Pages
  address or localhost, whichever the person used). The app reads the tokens/code from the URL, removes them from the
  address bar immediately, and routes to the right screen. Implicit links (`#access_token=…`) are used so the link works
  in any browser or device, not only the one that asked for it.
- In the iOS/Android apps the links open the **website** (the app has no web address). The person confirms/resets
  there, then signs in inside the app with the password. No deep links are needed for sign-in.
- Code: `src/lib/auth/` (client is lazy-loaded; nothing loads or connects unless the two variables were set at build
  time), `src/lib/sync/` (local-first sync), `supabase/` (schema, set-up script, email templates).
- Manual fallback for the database: Supabase → **SQL Editor** → paste `supabase/schema.sql` → **Run** (safe to repeat).
