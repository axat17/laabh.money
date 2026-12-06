# Laabh QA report

Independent QA pass against [UX-SPEC.md](UX-SPEC.md) (the bar: usable by someone with no computer knowledge, or a child).
Date of pass: Dec 6, 2026 (real clock) plus injected dates.

## What was tested
- **Widths:** 320, 390, 768, 1280 px; light and dark color schemes; screenshots at deviceScaleFactor 1, all looked at.
- **Personas:** first-time Grandma (no cards), Busy Ravi (Amex Platinum, Amex Gold, Sapphire Preferred, Freedom Unlimited),
  Kid (big text and plain words only), keyboard-only user, secret link opened on a new phone, someone who removes everything,
  misspelled card names ("saphire", "amx gold", "capitol one", "amex plat"), a card with no free money (Citi Double Cash).
- **Every route:** 3 main tabs, More, all 8 tools, card pages, backup, about/faq/privacy/methodology/small print, calendar, unknown route.
- **Checks:** first line explains the page; at most one filled main button; banned words (full spec table) on every page
  outside opened-on-demand details; numbers agree across pages; deadlines on Dec 31 2026, Jan 1 2027, Mar 31 2027 and
  leap day Feb 29 2028 (via `page.clock`); Undo; toasts vs tab bar and the "Done" button; no horizontal scroll at 320 px;
  visible focus ring; back button; deep links after reload; friendly 404; data load failure (blocked `data/*.json`) and
  "Try again"; no console errors; no external requests; axe-core (serious/critical) on every route; bundle size.

## Bugs found and fixed (16)
| # | Bug | Fix |
|---|---|---|
| 1 | Home (no cards): card search below the fold on a 390×844 phone | 3 steps are now a compact 3-across strip |
| 2 | Search placeholder cut off on phones | "Type a card, like Amex Gold"; smaller padding ≤360 px |
| 3 | **Freedom Unlimited/Flex on their own were valued like Sapphire points** — showed "$2.25 per $100" while saying "1.5% back" | Cash-back cards earning bank points count at 1¢ unless you also own a points card of that bank |
| 4 | Which card said "It gives 5% back" next to "$7.50 for every $100" | Reason/"Why?" talk about points when the card is valued as points |
| 5 | "more than your other cards" shown when cards tie | "the most of your cards" |
| 6 | Freedom Flex's Q4 donations bonus (tagged "other") shown as **5% on everything else** | Rotating bonuses never apply to the catch-all "everything else" |
| 7 | Free money "You can get up to $3,338 this year" — didn't match the card pages ($3,438) and claimed the whole year was still available in December | Total includes card-year money (same as card pages); text "Your cards give you up to $X of free money a year" |
| 8 | Search "amx gold" found nothing; "amex plat" put Delta Platinum first | Search matches short names ("Amex Platinum") and 3-letter typos |
| 9 | Card page said "your Amex Gold" for a card you don't have | "the Amex Gold" |
| 10 | Card with no free money: card page silently had no section | Plain note: it still pays you back when you shop |
| 11 | "Remove everything" had no Undo | Toast with Undo (10 s) |
| 12 | Unknown route: no plain first line | Friendly page: "The link may be old or have a typo. Your cards are still safe." |
| 13 | Secret-link "Load these cards?" dialog: Tab escaped the modal; Escape didn't close it | Focus kept inside; Escape = "No thanks" |
| 14 | At 320×640, the two first-card messages covered the "Done — show me my results" button | Compact toasts; on first visit they sit above the Done button |
| 15 | axe: card picker buttons' aria-label hid the visible name; "✓ Added" badge 3.4:1 contrast; card page details table not keyboard-scrollable | Visible name + hidden full name; darker green; focusable labelled region |
| 16 | "Apple" instead of "Apple Card"; 12.8 px badges on the calendar | Single-word short names keep the full name; badges 14.4 px |

Each has an automated check (see below), except visual-only #16.

## Remaining known issues (honest)
- **Data, not app** (public/data is out of scope for this pass): Freedom Unlimited's flights earn shows 5x "direct or via
  issuer portal" (really Chase Travel only); Amex Platinum Uber money is $15 every month (December is $35); Equinox listed
  as $300 once a year; Uber Cash marked as needing sign-up. Freedom Flex Q4 2026 rotating categories include "other".
- **Bundle:** main JS is 391 kB (122 kB gzip) — react-dom, react-router and zod (full) dominate. Fine for a static site but
  could drop ~30 kB gzip with `zod/mini` (needs a change to `src/lib/schema.ts`, not touched here). No images or web fonts.
- "This month" deadlines use the phone's local date; a person travelling across time zones near midnight on the last day of
  a month may see the next month's list a few hours early/late.
- Small detail text (14.4 px) is used for "how to use" lines and footnotes; main text is 18 px.
- Playwright screenshots taken during the Which-card smooth scroll look shifted; this is a capture artifact, not a layout bug.

## How to run the tests
```
npm test               # unit tests (vitest)
npm run validate:data  # data files match the schema
npm run e2e            # builds, starts a preview server, runs every e2e/*-check.cjs
node e2e/qa-check.cjs  # one file, against an already running `npx vite preview --port 4173`
```
e2e files: `ux-check.cjs` (spec acceptance personas), `tools-check.cjs` (More tools), `a11y-check.cjs` (axe-core on every
route, 390/1280 px, light/dark, incl. the secret-link dialog), `qa-check.cjs` (regressions from this report).
Browser: the `playwright` devDependency (pinned 1.63.0). CI runs `npx playwright install --with-deps chromium` then
`npm run e2e` (ci.yml on pull requests, deploy.yml before publishing). Locally, `e2e/lib.cjs` falls back to
`/opt/pw-browsers/chromium` only if that path exists.
