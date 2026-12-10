# PerkPilot v6 roadmap — growth + habit features (owner approved "do all", 2026-12-09)
Rules unchanged: free, no mandatory account, no email collection, no paid APIs/AI at runtime, local-first, plain language (docs/UX-SPEC.md), stock antd + docs/BRAND-V2.md (Apple-style, 8-pt grid), legal wording updated with each feature. Skipped on purpose: newsletters/email, live deals/coupons, bank/credit-score connections.

## Running now (do not start until these land and are QA'd): palette v3 + card-frame fix · card-image pipeline · Debt & loans
Then deploy as ONE release. After that, in this order (each wave: build → vitest/validate/build/e2e → screenshots → deploy):

### Wave A — search traffic (mostly static-page generation; scripts/seo + small app routes)
1. Standalone calculator pages for search: mortgage, car loan, credit-card payoff, APR calculator, loan comparison — each a static SEO page with the interactive calculator, short explainer, FAQ + JSON-LD (SoftwareApplication/FAQPage), canonical + sitemap.
2. "Does <store> count as <category> on <card>?" pages (stores × cards where data supports a firm answer; cap by value/size; FAQ JSON-LD; links between related pages).
3. Rotating-categories page "This quarter's 5% categories" (Discover, Chase Freedom Flex, Citi Custom Cash notes where relevant; current + next quarter; activation reminder via ICS/native), static + app route.
### Wave B — habit features
4. Card news / "What changed" page + Atom/RSS feed generated at build from the card-watch/admin history (catalog_history + proposals accepted) with a hand-written news entry option in admin; per-card history section.
5. Application rules tracker: Chase 5/24, Amex 1/90 + 2/90 + lifetime bonus language, Citi 1/8 + 1/65, Capital One/Barclays/BoA/US Bank rules — curated rules JSON with sources + "last verified"; user-entered application dates (local only) → eligibility dates + reminders.
6. Annual-fee decision reminder: per-card "fee date" (month the card was opened already known) → reminder 30 days before + link to "Is my card worth it?"; native + ICS.
7. Credit & bills calendar: merges statement close/due days (from Debt), credit resets, bonus deadlines, fee dates, rotating-category activations in the existing calendar.
### Wave C — audience + reach
8. "Building credit in the US as a newcomer" guide + simple card finder for thin/no-file (SSN vs ITIN, secured/student/starter cards, timelines, what to expect, what NOT to do) — educational, sourced, no approval promises; static SEO pages.
9. Spanish version: i18n framework (lazy locale chunks), full UI + learn/guide content translated (reviewed list of terms), language switch, hreflang on static pages; no runtime AI.
10. Embeddable "Best card at <store>" widget: tiny script/iframe + docs page + generator in app; links back; no tracking; own privacy note.
11. Shareable result cards (privacy-safe, no personal data): card score / free money total as an image generated client-side (canvas) with an opt-in share sheet. (Only after everything above.)
### Wave D — native/extension (needs devices / store review; build code + checklists)
12. Home-screen widgets (iOS WidgetKit + Android App Widget) showing best card per chosen category from on-device data.
13. Browser extension (Chrome/Edge/Firefox) showing best card on supported store sites; fully local; store-review notes.
14. Done: "Book a different airline" on /transfers: 1- and 2-step (same-alliance) points paths from src/data/airlines.json via src/lib/tools/paths.ts (no prices/availability; data needs check).
15. Done: Budget (/budget): a simple monthly budget you type in (no bank links). Starter categories, "left to spend", per-category bars, best-card hint per category from your own cards. Pure logic in src/lib/budget/, page in src/features/budget/, on-device only (`perkpilot.budget.v1`); not in backups, share links or account sync (kept separate on purpose).
## Each wave must include
16. Done: Due dates (/due): optional limit, balance, statement closing day and payment due day per card; list sorted by next due date, share of limit used with plain-word bands (under 30% / 30-50% / over 50%), a total across cards, and an .ics with a monthly due-date event per card. Pure logic in src/lib/due/, page in src/features/due/, on-device only (`perkpilot.due.v1`); not in backups, share links or account sync.
17. Done: Savings goals (/goals) and Net worth (/net-worth): typed-in goals with on-track hints, and a monthly own-minus-owe snapshot that also shows your My debts total (read only). Pure logic in src/lib/goals/ and src/lib/networth/, on-device only (`perkpilot.goals.v1`, `perkpilot.networth.v1`); not in backups, share links or account sync.
18. Done: Card applications (/applications): log each card you applied for (card, date, approved/declined/pending, opened date, note, personal or business); big count of new personal cards in the last 24 months, Chase 5/24 status with the date you drop under, plain rules for Amex, Citi, Capital One and others from `src/data/appRules.json` (marked `from-training-needs-check`, verified 2026-12-10), and a Yearly fees section with a fee month per card and an .ics with a yearly event and 30-day reminder. Pure logic in src/lib/applications/, page in src/features/applications/, on-device only (`perkpilot.applications.v1`); not in backups, share links or account sync.
19. Done: "New to the US?" credit guides: four plain articles in Learn (how credit works, building credit from zero, what carries over, mistakes to avoid), each under 350 words with a verified date and links to the tools; entry link on the Add cards page.

Legal/privacy updates, a11y (axe), 320px, dark mode, screenshots, docs, tests, bundle budget (initial ≤ 290 KB gz), and a deploy with CI green.
