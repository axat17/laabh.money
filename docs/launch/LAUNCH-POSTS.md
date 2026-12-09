# Laabh launch posts (drafts)

Post these yourself, from your own accounts, **after** the Ant Design release is live and you've tried every feature mentioned. Before posting anywhere: read that community's self-promotion rules, edit the wording into your own voice, and reply to comments honestly (including "good idea, not built yet").

Fill in: `[URL]` = https://laabh.money (or https://axat17.github.io/laabh.money until the domain is connected). `[REPO]` = https://github.com/axat17/laabh.money

Facts to keep true (remove any line that stops being true): free, open source (MIT), no ads, no affiliate links, no paid features; works without an account; optional account only to sync between devices; anonymous visit counting with Cloudflare Web Analytics (no cookies); 142 US cards and 3,100+ stores; card data comes from public sources and can be wrong — "Report a mistake" on every card.

---

## 1. Reddit — r/CreditCards (check the rules / use the weekly thread if required)

**Title:** I built a free, open-source tool that tells you which card to use and reminds you about credits before they expire

**Body:**
I kept forgetting my monthly Uber/dining/streaming credits and losing track of which card to use where, so I built a small website for it: **Laabh** ([URL]).

- **Which card?** Tap what you're buying (groceries, gas, flights…) or type a store, and it tells you which of *your* cards gives the most back — in plain dollars ("about $6 back per $100"), with the fine print (caps, "only if booked through the bank's travel site", etc.).
- **Free money checklist:** every credit across your cards, grouped by when it runs out, with a tick box and calendar/phone reminders.
- **Stores near me** (optional, only when you tap it).
- 142 US cards, 3,100+ stores.

No ads, no affiliate links, nothing to buy. You don't need an account; your cards stay on your device. Code is open source: [REPO]

Card terms change constantly and I'm sure some data is wrong or missing — every card has a "Report a mistake" button and I'd really appreciate corrections. What would make this more useful for you?

---

## 2. Reddit — r/churning (ONLY in the Daily Discussion thread, as a comment)

Made a free open-source credit tracker / "which card" tool, no affiliate links, no login required: [URL]. Tracks monthly/quarterly/semiannual/annual and card-year credits with .ics + phone reminders, ranks your cards per category using normal (non-portal) rates and shows portal rates separately. 142 cards so far; data corrections very welcome via the in-app "Report a mistake" or GitHub ([REPO]).

---

## 3. Reddit — r/ABCDesis / r/IndianAmerican (check rules; flair as "Project" if available)

**Title:** Made a free tool called Laabh (लाभ) — which credit card to use at Patel Brothers, Costco, gas, etc. + reminders for card credits

**Body:**
Laabh means "benefit / gain", which felt right 🙂. It's a free website ([URL]) that tells you which of your credit cards gives the most back where you're shopping — including desi grocery stores like Patel Brothers and Apna Bazar — and reminds you about monthly credits before they disappear. It's built for people who don't want to read 20 blog posts: big buttons, plain words, dollars not "points multipliers".

No ads, no affiliate links, no sign-up needed. Open source: [REPO]. Feedback (and missing stores!) very welcome.

---

## 4. Hacker News — Show HN

**Title:** Show HN: Laabh – open-source credit card benefits tracker with no login

**Text:**
Laabh ([URL]) is a free tool for US cardholders: pick your cards, and it tells you which one to use per category or store (in dollars per $100, normal vs. travel-portal rates separated), and lists every statement credit grouped by deadline with tick-offs and calendar/phone reminders.

Some details that may interest HN:
- Static React app on GitHub Pages; wallet lives in localStorage by default; optional Supabase account only for cross-device sync (row-level security, one row per user).
- Card data is plain JSON (142 cards) validated with zod; a daily GitHub Actions job (rule-based, no LLM) fetches issuer pages politely, extracts only unambiguous numbers with attribution checks, and opens PRs for human review.
- Store catalog (3,100+) generated from OpenStreetMap's name-suggestion-index; "stores near me" queries Overpass with location rounded to ~1 km, only on tap.
- No ads/affiliates; cookieless Cloudflare analytics only.

Source (MIT): [REPO]. The data is the hard part — corrections are the most useful feedback.

---

## 5. Product Hunt

**Name:** Laabh
**Tagline (≤60 chars):** Which card to use + never waste a card credit again
**Description:** Free, open-source helper for US credit cards. Tell Laabh which cards you have; it tells you which one to use for groceries, gas, flights or a specific store, and reminds you about the free credits your cards give you before they expire. No ads, no affiliate links, no sign-up required.
**First comment (maker):** Built this as a personal learning project because I kept forgetting my monthly credits. Everything is free and open source (MIT) — there's nothing to buy. Data comes from public sources and changes often, so please hit "Report a mistake" if you spot anything wrong. Would love to hear which feature you'd want next.
**Gallery:** use the screenshots in `docs/screenshots/` (Which card answer, Free money, Home dashboard, a mobile shot).

---

## 6. Short video scripts (TikTok / Reels / Shorts, 30–45 s, screen recording + voice)

**A — "You're wasting free money"**
1. (0–3 s) "If you have an Amex Platinum, you're probably wasting hundreds of dollars a year."
2. (3–15 s) Add card in Laabh → Free money tab shows every credit with deadlines.
3. (15–25 s) Tick one off → "Add reminders to my calendar".
4. (25–35 s) "It's free, no ads, no sign-up. Laabh dot money." 

**B — "Which card at Patel Brothers?"**
1. "Which credit card should you use at Patel Brothers?"
2. Type the store → answer card with "$X back per $100".
3. Show Costco caveat ("Costco only takes Visa in-store").
4. "Free at Laabh dot money."

**C — Seasonal (post Dec 20–30, Jun 20–30):** "Your yearly card credits expire in X days — here's how to check in 10 seconds."

---

## 7. Tip email to points blogs (Doctor of Credit / Frequent Miler tip forms)

Subject: Free open-source card credit tracker (no affiliate links)
Hi — I made a free, open-source tool that tracks card credits by deadline and ranks a user's own cards per category/store (normal vs. portal rates shown separately): [URL]. No ads, affiliates or paid tier; code at [REPO]. Thought your readers might find it useful; corrections welcome. Thanks!

---

## Launch checklist
- [ ] Site live on the final domain; Search Console + Bing sitemap submitted (see docs/seo.md)
- [ ] Every feature mentioned above works on phone + desktop
- [ ] Screenshots refreshed
- [ ] Employer social-media policy checked before posting under your name
- [ ] Space posts out over 1–2 weeks; don't cross-post the same text the same day
