# PerkPilot UX Spec — "explain it like I'm 5"

**Goal:** a person who barely uses computers (or a 10-year-old) understands in 5 seconds what PerkPilot does and gets an answer in 3 taps. UX decides whether people come back. This spec overrides any earlier UI decisions.

## Front page

- New visitors (no cards, not signed in) see `src/features/landing/LandingPage.tsx` at `/`, with no app menus. Anyone can open it at `/welcome`.
- One job: pick a first card. Signing in is offered but never needed.

## Calculators

- Small calculators are data: add one to `src/lib/calc/defs.ts` and it appears in the list, the search and the tests.
- Answer first; on phones it stays in view while you type. Every number is an editable estimate, with its source and date.
- State home costs live in `src/data/homeCosts.ts`. Update `HOME_CHECKED` and `HOME_RATE` when you check them again.
- Charts use `@mui/x-charts`, loaded lazily, and always sit next to the same numbers as text.

## The one-sentence pitch (shown on the home screen, huge)
> **Tell us which credit cards you have. We'll tell you which card to use, and remind you about free money your cards give you.**
Sub-line: "Free. No sign-up. Your info stays on your phone."

## Golden rules
1. **One screen = one job = one big button.** Never more than one primary (filled) button per screen.
2. **Plain words only.** Reading level: 5th grade. Short sentences. Use "you".
3. **Show, then explain.** Pictures (card art, emoji icons) before text. Details hidden behind "Why?" / "See details" toggles.
4. **Money in dollars, never in jargon.** "You get about $3 back for every $100 you spend" — not "3x", "cpp", "multiplier", "MR".
5. **Never scold.** No "missed", no red guilt numbers. Celebrate what they used.
6. **Big and calm.** Body text ≥ 18px, tap targets ≥ 48px, generous spacing, high contrast (WCAG AA+), max ~3 items of info per card/tile.
7. **Always say what to do next.** Every empty state and every page ends with the next obvious step.
8. **Every page starts with a one-line "What is this?"** in plain words.
9. **Works great on a phone first.** Bottom tab bar on mobile; top tabs on desktop. No dropdown menus. No hover-only info.
10. **Never lose their stuff.** Saving is automatic and explained in one friendly line.

## Banned words in the UI (use the replacement)
| Don't say | Say |
|---|---|
| benefits / credits / perks (as headings) | **Free money** (e.g. "$10 free Uber money every month") — "credit" may appear in small detail text |
| multiplier, 3x, earn rate, cpp, cents per point, valuation | "about $X back for every $100" |
| currency, Membership Rewards, Ultimate Rewards (as concepts) | "points" (program name only in details) |
| period, monthly/quarterly/semiannual | "every month", "every 3 months", "twice a year", "once a year" |
| anniversary, card open date | "the month you got this card" |
| annual fee | "yearly fee" |
| net value | "Is this card worth it?" → "Yes — you get about $X more than you pay" / "Only if you use the free money" |
| wallet | "My cards" |
| merchant | "store" / "where you're shopping" |
| export / import / share link | "Save a backup" / "Open my backup" / "Send to my other phone" |
| .ics | "Add reminders to my calendar" |
| rotating categories | "Bonus stores that change every 3 months" |
| sign-up bonus | "Welcome bonus" |
| transfer partners | "Turn points into flights & hotels" |

## Information architecture (only 3 main tabs)
Bottom tab bar (mobile) / top tabs (desktop), icon + label, always visible:
1. **🃏 My cards** (`/`) — add/remove cards; home.
2. **🛒 Which card?** (`/which-card`) — "What are you buying?"
3. **🎁 Free money** (`/free-money`) — the use-it-or-lose-it checklist + reminders.
Plus a quiet 4th tab **☰ More** (`/more`) — a simple list of big rows, each with emoji + plain name + one-line description:
- 📅 Reminders calendar (`/calendar`)
- 🧮 Find my best card combo (planner, `/planner`)
- ➕ Which card should I get next? (`/add-next`)
- ⚖️ Compare two cards (`/compare`)
- ✈️ Planning a trip or big purchase? (`/trip`)
- 🔄 Bonus stores that change every 3 months (`/rotating`)
- 🎉 Welcome bonus tracker (`/bonuses`)
- 💰 What are my points worth? (`/points`)
- 🗺️ Turn points into flights & hotels (`/transfers`)
- 💾 Save or move my cards (`/backup`)
- ℹ️ How PerkPilot works / Privacy / FAQ (`/about`)
Old routes (`/wallet`, `/benefits`, `/best`, `/merchants`, etc.) must redirect to the new ones so links never break.

## Screen-by-screen
### First visit (no cards) — `/`
- Big pitch sentence + sub-line.
- **3 picture steps** in a row/stack: ① "Pick your cards" ② "See which card to use" ③ "Get free-money reminders".
- Big search box: label "Which cards do you have?", placeholder "Type a card, like Amex Gold" (short enough to show in full on a 320px phone). Results show card picture + name; tap = added (instant, with a little "✓ Added" toast and an Undo).
- Below search: "Popular cards" grid of tappable card pictures (≈12). Optional filter by bank as big chips ("Amex", "Chase", "Capital One", "Citi", "Discover", "Wells Fargo", "Bank of America", "Other").
- "Can't find your card? Tell us" link (prefilled GitHub issue).
- Primary button appears once ≥1 card: **"Done — show me my results →"** (goes to Which card?).

### Returning visit (has cards) — `/`
- Greeting: "You have 3 cards." + card pictures in a row (tap → card page; small ✕ remove with confirm/undo).
- Two big answer tiles: **"🛒 Which card should I use?"** and **"🎁 You have $X free money to use this month"** (number = still-unused this month/soonest deadline, never "missed").
- One gentle tip of the day based on their cards (e.g. "Your Amex Gold gives $10 Uber money every month. Used it yet?").
- "+ Add another card" (secondary).

### Which card? — `/which-card`
- One-line: "Tap what you're buying. We'll tell you which of your cards gives the most back."
- Search box: "Or type the store name (like Costco, Uber, Amazon)".
- Grid of ~12 big emoji tiles: 🛒 Groceries, 🍔 Restaurants & food delivery, ⛽ Gas, ✈️ Flights, 🏨 Hotels, 🚕 Uber/taxi/trains, 📦 Online shopping, 💊 Pharmacy, 📺 Streaming, 🧾 Bills & phone, 🏬 Costco/Sam's, 🧺 Everything else.
- **Answer view** (same page, scrolls into view / or route `/which-card/:category`): big card picture + "**Use your Amex Gold**" + "You get about **$8 back for every $100**." + one plain reason. Caveats in a soft yellow note in plain words ("Only at US grocery stores, up to $25,000 a year. Walmart and Target don't count."). Then "Your other cards" smaller list with $ per $100. "Why?" toggle reveals the math. Small text "A card you don't have would give $X — see Which card should I get next?" (informational, no affiliate).
- No-cards state: "Add your cards first so we can pick the best one" + button.

### Free money — `/free-money`
- One-line: "Your cards give you free money for certain things. If you don't use it in time, it disappears. Tick it off when you use it."
- Progress: "You've used $X of $Y this year 🎉" (friendly progress bar).
- Groups by **deadline**, not by period name: "Use before Dec 31 (this month)", "Use before Mar 31", "Use before Jun 30", "Use this year", "Once per card year (from the month you got the card)".
- Each item = row: emoji/card art, **"$10 Uber money"**, "from Amex Gold", "How: add this card to your Uber app" (1 line), big toggle button **"I used it ✓"** (toggles; used rows collapse into a "Done 🎉" section).
- "Needs a quick sign-up first" small badge when enrollment needed: "Turn it on once in your Amex app".
- If a card year item needs the month: inline friendly picker "When did you get this card? [Month] [Year]".
- Big button: **"📅 Add reminders to my calendar"** (downloads the .ics; explain: "Your phone will remind you a week before money runs out.").
- Never show "missed".

### Card page — `/card/:id`
- Card art, name, "Yearly fee: $250".
- **"Is this card worth it?"** plain verdict.
- "What it gives you": short bullet sentences in dollar terms ("About $4 back for every $100 at restaurants").
- "Free money" list. Then a collapsed "All the details" (raw table, sources, last checked date, "Report a mistake").
- "Information checked on <date>" / for unverified: "We haven't double-checked this card yet — check with your bank."

### Backup — `/backup`
- Plain: "Your cards are saved on this device only. No account needed. To keep them safe or use them on another phone:"
- 3 big buttons: "📋 Copy my secret link" (explain: open it on any device to get your cards back), "💾 Download a backup file", "📂 Open a backup file". Plus "🗑️ Remove everything" (with confirm).
- The persistence banner is replaced by a one-time friendly toast after first card added: "Saved on this device 🔒 — no sign-up needed. [Make a backup]".

### More tools pages
Same rules: first line explains, plain words, dollars not multipliers, one primary action, sensible defaults so something useful shows with zero input (e.g. planner pre-filled with "Typical family" spending the user can adjust with + / − steppers or simple sliders labelled "$ per month").

## Visual design
- Warm, friendly, calm: white background, near-black text, one blue for the single primary action, burgundy for the one answer panel, soft green for "used/done".
- Font: system UI stack, 18px base, 1.5 line-height; headings bold and short.
- Card art: rounded rectangles with gradient from imageHue + bank name + card short name (looks like a real card).
- Emoji icons are fine (no icon fonts / external assets).
- Motion: tiny and optional (respect prefers-reduced-motion).
- Dark mode supported but light is primary.

## Acceptance tests (must be automated with Playwright, mobile 390px AND desktop 1280px)
Personas:
- **Grandma Asha** (first time, 1 card): lands → understands → adds "Discover" via search → taps Done → taps Groceries → sees "Use your Discover it" with $ per $100 — in ≤ 5 taps after typing.
- **Busy Ravi** (4 cards: Amex Platinum, Amex Gold, Sapphire Preferred, Freedom Unlimited): Free money shows this month's items → ticks "I used it" on Uber → reload → still ticked → downloads reminders file (valid .ics).
- **Kid test**: no banned word from the table appears in visible text on the 3 main tabs (automated scan of innerText for: multiplier, cpp, currency, period, anniversary, merchant, export, import, .ics, net value, semiannual, quarterly, valuation, "missed").
- **Mover**: copies backup link → opens in new context → "Load these cards?" → cards appear.
- **Store search**: types "costco" → answer explains Costco only takes Visa / wholesale caveat.
- Old links redirect (`/#/benefits` → Free money etc.).
- axe-core: zero serious/critical accessibility violations on every main page; tap targets ≥ 44px; no horizontal scroll at 320px and 390px; no console errors; no external network requests.

## Home and habits (December 2026)
- Home has one to-do card ("$X of free money ends this month"), then quick answers, cards, progress and the score. Say each number once.
- Weekly check-in (`/check-in`): up to 5 yes / not yet questions about free money that ends within 45 days. Progress (`/progress`): total used, milestones, the year, a weekly calendar reminder.
- Habit rules: count only free money people already have. Never reward spending or opening cards. Never say a streak was lost, never compare people, no countdown pressure beyond real end dates. The check-in can be turned off. Data stays in `perkpilot.habits.v1` on the device and goes in the backup with the other money tools.

## Structure rules (December 2026)
- Answer first: a page opens with its result, then the controls that change it (`Which card?` on phones, `Is my card worth it?`).
- One line per item, details on tap. Say when something must be turned on first without opening it.
- Phones: tab pages show the menu, pages below a tab show a back arrow. Tab labels stay on one line.
- `More` is grouped by what people want to do and can be searched. Tools without a group land in "Backup & help", so add new ones to `GROUPS` in `MorePage.tsx`.

## Showing a card (24 Dec 2026)
A card is its name plus a small bank logo (`CardLogo`: 36px in lists, 56px beside a page's main answer). Never a card-size tile and never a photo of the card: photos took too much room and could be wrong. Banks without a free logo get letters.
