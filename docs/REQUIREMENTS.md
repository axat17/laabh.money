# Laabh — Product Requirements (v1, full scope, USA only)

Laabh (Hindi/Sanskrit: "gain, benefit") — **laabh.money**. Tagline: *Get the most from the cards you already have.*
Free, no login, no database, private by design. Static React site on GitHub Pages; "backend" = scheduled GitHub Actions data pipeline.

## 1. Principles
1. **Wallet-first**: everything is computed from the cards the user says they own.
2. **No account, no server state**: wallet lives in the browser; portable via share link and file export.
3. **Trust over revenue**: no affiliate links, no sponsored ranking, no ads, no analytics, no trackers.
4. **Honest data**: every number shows source + "last verified"; unverified data is labeled; "Report an error" on every card.
5. **Free forever, simple**: <3 taps to the answer. Mobile-first, accessible (WCAG AA), light/dark.
6. USA consumer credit cards only. Not financial advice; no issuer affiliation.

## 2. Users
- **Maximizer**: holds 4–10 premium cards, forgets credits, wants a calendar and category ranking.
- **Casual holder**: 1–3 cards, wants "which card at the grocery store?".
- **Shopper**: 0–1 cards, wants "what card should I add next?".

## 3. Wallet persistence without login (REQ-W)
- W1 localStorage key `laabh.v1` (versioned, migration-safe, tolerates corruption): cardIds, per-card open date (anniversary), used-benefit marks, points balances, sign-up-bonus progress, spend profile, settings.
- W2 Shareable link: wallet encoded into the real query string `?w=…` (works with HashRouter). On open, offer *Load / Merge / Ignore*; never silently overwrite.
- W3 Export/Import JSON (full state). Import validates with zod.
- W4 Banner explaining that clearing browser data erases the wallet; link/export is the backup. Request `navigator.storage.persist()`.
- W5 "Clear all my data" button.

## 4. Features (all in v1)
### 4.1 Card catalog & wallet
- Search-as-you-type picker (fuzzy over name/issuer/currency), filter chips (issuer, annual fee, type: cashback/points/miles, tags), browse-all grid, quick-add popular cards.
- Wallet summary: total fees, total annual benefit value, net value, per-card "pays for itself?" meter, currencies held.
### 4.2 Benefits tracker
- All benefits across the wallet, grouped by reset period: monthly, quarterly, semiannual, annual, anniversary-year, multi-year, one-time.
- "Used" checkbox per benefit per period (period keys: `2026-12`, `2026-Q4`, `2026-H2`, `2026`, anniversary-year key). Remaining $ this period, expiring-soon badges, enrollment-required flag, how-to-use text.
- Anniversary-based credits: ask for card open date inline.
- "Money left on the table this year" headline number.
### 4.3 Calendar
- Quarterly and annual views: what resets/expires and when, per card, used/unused state.
- `.ics` download with recurring events and alarms (7 days and 1 day before period end), generated client-side. Option to choose reminder lead times.
### 4.4 Best card by category
- Category grid; ranks the **wallet** by effective ¢ per $1 (multiplier × cents-per-point), handling caps, post-cap rate, rotating quarters, portal-only notes. Toggle points-value vs raw multiplier; per-currency valuation from currencies.json with user override.
- Shows #1 with reason; "best card you don't own" teaser (informational).
### 4.5 Merchant lookup
- Search merchant → category → best wallet card; shows coding caveats (e.g. Whole Foods, Costco, Target, Amazon, Walmart, PayPal, rent, utilities) and per-card overrides.
### 4.6 Card detail pages
- Earn table, benefits, fee, sign-up bonus, rotating schedule, application rules (e.g. Chase 5/24), foreign-tx fee, sources, lastVerified + confidence badge, "Report an error" (prefilled GitHub issue).
### 4.7 Rotating-category tracker
- For Discover it / Freedom Flex etc.: this and next quarter's categories, activation reminder, cap progress; included in .ics.
### 4.8 Sign-up bonus tracker
- User adds a bonus start date; shows spend needed, deadline, daily spend pace, days left; included in .ics.
### 4.9 Points portfolio
- User enters point/mile balances per currency in wallet → estimated dollar value (low/default/high), expiry notes.
### 4.10 Transfer partner map
- Per currency: airline/hotel partners and ratios, with redemption tips; "where can my points go?" across the wallet.
### 4.11 Spend planner ("Optimize my wallet")
- User enters monthly spend per category (sliders/inputs; presets: Student, Family, Frequent traveler). Computes best card per category, projected annual rewards $ and net of fees/credit usage assumptions (user sets % of credits they'll realistically use).
### 4.12 "Which card should I add next?"
- Given wallet + spend profile, ranks catalog cards by marginal annual value (rewards gain + usable credits − fee), with sign-up bonus year-one view; explains the reasoning. Informational only.
### 4.13 Compare cards
- Side-by-side 2–3 cards: fees, earn by category, credits, net value for the user's spend profile.
### 4.14 Trip/purchase planning ("Which card for this?")
- Quick modes: flights, hotels, dining out, groceries run, big purchase (>$1000: warranty/protection notes where in data), foreign travel (foreign-tx fee 0% filter).
### 4.15 Content
- About / How it works / Data & privacy / Methodology (valuation policy) / FAQ / Disclaimer. Footer shows data generatedAt.

## 5. Data & pipeline (REQ-D)
- D1 Static JSON in `public/data`: cards, categories, merchants, currencies, meta (contract: `src/lib/schema.ts`).
- D2 Pipeline (GitHub Actions, weekly + manual): collects from a curated source list (issuer pages first, reputable public aggregators as cross-checks), LLM-extracts to schema JSON (Claude API, key in repo secret), validates (zod + semantic rules), diffs against current data, and opens a **pull request** for human review — never auto-publishes unreviewed changes. Facts only; no copying of prose; respect robots.txt/ToS; polite rate limits; every value carries its source URL.
- D3 Confidence flag per card; stale (>90 days unverified) cards show a warning in the UI.
- D4 Deploy workflow builds and publishes to GitHub Pages on merge to main; `CNAME` = laabh.money.
- D5 User-submitted error reports via prefilled GitHub issues (no backend).

## 6. Non-functional
- Lighthouse ≥ 95 perf/a11y/best-practices/SEO on mobile; initial JS < 200 KB gz (lazy-load tools pages); works offline after first load (service worker caching of app shell + data) — optional but desired.
- No cookies, no third-party requests. Strict CSP-friendly (no inline eval).
- Unit tests for all pure logic; Playwright smoke tests for core journeys.
- SEO: per-card static-friendly titles via HashRouter limits — add `sitemap`-style landing text on home and meta tags; (prerendering is a future option).

## 7. Non-goals / anti-goals
Account linking (Plaid), credit-score or approval odds, spend auto-import, affiliate-ranked results, ads, non-US cards, business cards (v1), storing any user data server-side.
