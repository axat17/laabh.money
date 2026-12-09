# PerkPilot v5 — feature expansion triage

Source: owner's 66-item feature list (2026-12-09). Ground rules stay: free forever, no paid
APIs/AI, no bank logins, no mandatory account, local-first, plain language (UX-SPEC: never say
"missed" — use "could earn more"). Every feature below is either built from `cards.json`,
curated static data, or what the user types in on their device.

Legend: ✅ already built (maybe enhance) · P1/P2/P3/P4 build phase · ✋ won't build (reason)

## Phase 1 — "Rewards manager" core (local math on data we already have) — ✅ built

Where things live: `src/lib/v5/*` (pure, unit-tested math), `src/pages/{WorthIt,MoreToGet,Report,Subscriptions}Page.tsx`,
`src/features/v5/*` (Today panel, score, usage bar), `src/data/subscriptions.json` (curated, checked by `npm run validate:data`
against `cards.json`). Saved on the device in the wallet (`usage`, `subscriptions`, `settings.todayDismissed`, `settings.baselinePct`);
all additive, so old wallets, backups and secret links still load, and sync merges the new fields.
Names in the app follow the plain-words rules: "Month & year report" (not "Monthly"), "Your card score" (not "wallet").

| # | Feature | Plan |
|---|---|---|
| 2, 7, 10 | Purchase calculator / best card at checkout / rewards calculator | ✅ **Built.** Which card? has an optional **amount** field: "$250 at Costco → Card A $5.00, Card B $3.75". Points shown in $ using pointValueCents. |
| 3, 4, 17 | Annual fee analyzer / break-even / retention | ✅ **Built** (`/worth-it`, "Is my card worth it?"): fee − (credits you actually use + rewards on your spend vs. a no-fee card) → Keep / Think about it / Downgrade. Shows break-even spend. |
| 11, 13 | Credit expiration radar / notifications | ✅ **Built.** Free money + "Ends this month" + calendar + phone reminders, now with lane chips (every month / every 3 months / twice a year / once a year). |
| 12 | Benefit utilization tracker | ✅ **Built.** store each "I used it" with date + value → "You used $410 of $1,200 this year" per card. |
| 31, 32 | PerkPilot Intelligence / daily opportunities | ✅ **Built.** Home "Today" panel: best card for today's top categories, credits ending soon, 1–3 tips. Rule-based. |
| 34, 38, 6 | What am I missing / underused cards / missed rewards | ✅ **Built.** **"More you can get"**: credits never used, categories where another card in your wallet earns more, cards doing nothing. (Spend-based version in P3.) |
| 35, 36 | Monthly / yearly wallet report | ✅ **Built.** report page (estimated): credits used, credits left, estimated rewards from spend profile, fees paid → net value. Print/save as PDF. |
| 8 | Subscription optimizer | ✅ **Built.** pick your subscriptions (Netflix, Spotify, Uber One, DashPass, Disney+, Walmart+…) → which card credit or bonus category covers each. |
| 9 | Wallet score | ✅ **Built.** 0–100, explained in plain words (credits used, category coverage, fees covered). No shaming. |
| 5, 37 | Wallet optimizer / spending planner | ✅ Planner + Add next. (Best-card grid still to do.) |
| 15 | Card overlap detector | ✅ **Built.** flags duplicate credits/categories across your cards. |
| 18 | Welcome bonus tracker | ✅ **Built.** Bonuses tool: type the day you got the card, add or take away purchases, see days left and dollars per week; reminders go in the calendar file. |

## Phase 2 — Travel & benefits (needs curated benefit data)

Data work first: add structured `protections` to cards.json (rental car primary/secondary,
trip cancel/delay, baggage, purchase protection, extended warranty, cell phone, lounge networks,
free bags, hotel/airline status) with sources, validated by zod + the card watch.

| # | Feature | Plan |
|---|---|---|
| 14 | Card benefit search | P2 "Which of my cards covers rental cars?" — keyword + synonym search over protections (no AI). |
| 22, 26, 27, 25 | Travel protection / rental car / airline / hotel benefits | P2 comparison tables filtered to your wallet. |
| 21 | Airport lounge finder | P2 curated lounge list by airport code (Centurion, Capital One, Chase Sapphire, Priority Pass where public) → "At JFK you can use…". |
| 23, 30, 24 | Points vs cash / travel reward calc / portal vs direct | P2 enter cash price + points price → cents-per-point verdict; portal rates already in data. |
| 28, 29 | Trip wallet planner / foreign fee checker | ✅ Trip tool. Enhance with protections + lounges. |
| 16 | Card upgrade/downgrade guide | P2 curated product-change paths (e.g. Sapphire Preferred → Freedom Unlimited). |
| 19, 20 | Application tracker / points expiration | P2 user-entered: application dates, 5/24 counter, loyalty balances + expiry reminders. |
| 59, 66 | Glossary / education center | P2 plain-language guides (static pages, also SEO). |
| 60–64 | Utilization, due dates, statement close, interest, payoff | P2 local calculators + reminders; entered by user, never linked to a bank. |
| 54, 55 | New card alerts / change history | P2 build-time `changelog.json` from the card-watch history → "What's new" + per-card history. |
| 56 | Promotion calendar | ✅ rotating categories + calendar; add known promo periods. |
| 65 | Comparison guide | ✅ Compare tool. |

## Phase 3 — Household & spending

| # | Feature | Plan |
|---|---|---|
| 47, 48, 50, 51 | Family wallet / shared benefits / household optimizer / authorized users | P3 multiple people in one wallet ("Me", "Partner"); best card across everyone; syncs if signed in. |
| 49 | Private sharing | ✅ (moving payload into URL fragment in v4). |
| 6 (full) | "Could have earned more" from real spend | P3 **import a bank CSV locally** (parsed in the browser, never uploaded) or type purchases → per-purchase comparison. |
| 44 | Store loyalty programs | P3 user-entered list shown next to the store answer. |
| 40, 46 | Merchant comparison / local | ✅ Which card + Stores near me. |
| 52, 53, 58 | Community updates / offer verification / corrections | P3 "Report a fix" → pre-filled GitHub issue form (free, public, no backend). |

## Phase 4 — Later / optional

| # | Feature | Plan |
|---|---|---|
| 42 | Browser extension | P4 separate open-source extension reusing the same JSON, all local. |
| 43 | Receipt scanner | P4 on-device OCR (lazy-loaded), opt-in; nothing uploaded. |
| 1, 41 | Reward stacking / online shopping | P4 partial: **stack calculator** — card earn + portal % + loyalty % + offer you type in → total. Honest: we can't fetch bank offers/portal rates for you. |

## Won't build (and why)

| # | Feature | Reason |
|---|---|---|
| 1 (auto) | Automatic stacking of bank offers & portal rates | Amex/Chase offers are per-account behind login; portal rates need scraping against ToS. No free, legal source. Manual stack calculator instead. |
| 39, 45 | Deal finder / coupon matching | Same — no free legal deals feed; would also invite affiliate-style monetization we've ruled out. |
| 46 (deals part) | Local deals | No data source; nearby stores + best card already ships. |
| 57 | Card reviews | Moderation, fake reviews and legal exposure for a solo, unpaid maintainer. |

## Build order

1. Finish v4 luxury redesign + rename (in progress).
2. Phase 1 (one wave, all local math) → QA → ship.
3. Phase 2 data expansion (protections/lounges) → features → ship.
4. Phase 3, then Phase 4 as time allows.
