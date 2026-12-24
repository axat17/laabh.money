# PerkPilot brand (older notes)

> Replaced in December 2026 by the Ionic, iPhone-style look. See [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md). Kept for the logo and wording history.

**v6 is the binding brand.** It keeps the v5 plain look (white and warm-neutral surfaces, near-black ink, one restrained blue accent, flat, no gold, no gradients, no glow) and moves the whole UI onto stock MUI (`@mui/material`). MUI is only the component library. It is NOT a Material or Google look: every colour, the typeface, the shape and the component defaults come from our own theme in `src/theme/theme.ts`. v5 and everything below it are superseded.

## v6 rules
- Pages compose stock MUI components (AppBar, Drawer, BottomNavigation, Card, Button, TextField, Autocomplete, Tabs, Accordion, Dialog, Table, Alert, Slider, Switch ...). No custom component library, no `.css` files, no Tailwind, no shadcn. Styling comes only from the theme (light + dark via CSS variables, `data-mui-color-scheme`) plus minimal `sx` for spacing and layout.
- Thin composition helpers only: `src/components/common.tsx` (Page, PageHeader, Section, EmptyState, Details, toasts, NumField, BarList) and `src/features/tools/shared.tsx`.
- Colour: single source `palettes` in `src/theme/theme.ts`; AA is enforced by `src/theme/theme.test.ts`. Light: page #F6F6F4, paper #FFFFFF, ink #0F172A, muted #596273, divider #E3E3DF, input border #868B95. Primary #2563EB for fills, #1D4ED8 for small blue text. Green #15703A (money earned only), amber #8A4B00 (deadlines), red #B42318 (errors). Dark: page #0B0B0C, paper #141414, text #F4F4F5, muted #A1A1AA, primary #60A5FA (text #7DB4FB), green #5FCB8A, amber #F2B65C, red #F87171.
- Type: Figtree (self-hosted via @fontsource/figtree, OFL), one family. h1 1.75rem/600, h2 1.25rem/600, h3 1.0625rem/600, body 1rem. Sentence case, no ALL-CAPS tracked labels, buttons are not upper-cased.
- Shape: `theme.shape.borderRadius` 10 px. Cards are outlined (1px hairline), Paper and Button have no elevation. No shadows, gradients or glow.
- Boldness is spent in ONE place: the Which card answer is a solid primary-blue card. Everything else stays quiet. One filled (contained) button per screen at most.
- Layout: permanent left Drawer on desktop (Home / Tools / Money, List subheaders), top AppBar with search and theme toggle, BottomNavigation on phones with a temporary Drawer for the rest. Touch targets >= 44px on phones.
- Logo: flat geometric "P" (`src/components/logoMark.ts`). Tagline: **Make every swipe count.**
- Voice: plain active sentences, sentence case. Banned in UI copy: "wallet", "benefits" (use "cards you have", "free money"). Never show invented values; show empty states with a next step.
- Static SEO pages (`scripts/seo`) stay plain HTML with their own small CSS; they only share the colours and the font name.

## Superseded v5 "plain" (historical, replaced by v6 above; colours and layout carried over)

### v5 promise
- Tagline: **Make every swipe count.** (app, index.html meta, manifest, SEO pages, README, OG image, logo lockup)
- No eyebrow lines, no serif headline. Home H1 is a modest sans heading; the search box comes first.

### v5 colour
- Light: page #F6F6F4 (very light warm grey), surfaces #FFFFFF, ink #0F172A, muted text #596273, borders #E3E3DF, control borders #868B95 (>= 3:1).
- ONE accent blue: #2563EB for fills, buttons, focus ring, bars and icons; #1D4ED8 (`brand-text`) for small blue text (AA 4.5:1).
- Green #15703A only for money earned / completed. Amber #8A4B00 for approaching deadlines. Red #B42318 for errors / urgent.
- Dark: page #0B0B0C, surfaces #141414, text #F4F4F5, muted #A1A1AA, accent #60A5FA (text #7DB4FB), green #5FCB8A, amber #F2B65C, red #F87171.
- No gold / champagne, no gradients, no glow, shadows are a single 1px hairline. Radii 8-12px (`--radius` .75rem; xl and 2xl are the same as lg). No large saturated panels: the "answer" element (`AnswerPanel`) is a white bordered card with a 4px blue (or green) left edge.

### v5 logo
A flat geometric "P" (stem + round bowl with a D-shaped counter), one colour, no chip, swoosh, pencil, card, gradient or stroke. Path in `src/components/logoMark.ts` (single source for `Logo.tsx` and `scripts/brand/gen.ts`). Wordmark "PerkPilot" in Inter Bold, one colour. Mark colour: #2563EB on light, #60A5FA on dark; app icon = white P on a #2563EB tile; works in monochrome and at 16px. `npm run gen:icons` regenerates the lockups (with tagline), one-colour dark lockup, app icon, favicon, PWA 192/512/maskable, apple-touch, OG image and the Capacitor / Android / iOS icon and splash sources.

### v5 layout
Desktop: slim sidebar grouped Home / Tools / Money. Mobile: bottom tab bar. Touch targets >= 44px. Home order: search ("Where are you shopping today?" + "Find my best card"), expiring free money + "Which card should I use?" module, compact cards preview with "View all cards", two compact totals (labelled with their period), then secondary insights. Answers always state their basis (usual rate, before caps, points valuation) and show the card's "last verified" date.

### v5 voice
Banned in UI copy: "wallet", "benefits" (use "cards you have", "free money"). Never show invented values; show empty states.

---
## Superseded v4 and earlier (historical, do not follow)

Historical note: v4 was binding until v5; everything below the "Superseded v3" line was already historical (v3 White, Blue & Burgundy on Ant Design) and no longer applies.** Reference: docs/brand/logo-v4-reference.png. Tokens live in ONE place: `src/styles/theme.css` (`:root` light, `.dark` dark; `.pp-panel` re-scopes them for the navy answer panel). Components: shadcn/ui (Radix) in `src/components/ui`, Tailwind v4, lucide-react icons, self-hosted Inter + Source Serif 4.

## v4 promise
- Tagline: **The right card. Right where you are.** (replaces "Right card. Every time." everywhere)
- Homepage eyebrow "YOUR PERSONAL REWARDS COMPANION", serif headline "Make every swipe count."

## v4 colour
- Midnight Navy #0B1B3B, Warm Ivory #F9F5E8, Champagne Gold #D7B57E, Muted Emerald #2E6B5A (good values), Slate #667085 (muted; UI uses #5B677A for AA), white cards.
- Light: ivory page, white cards, navy text, navy primary buttons, gold accents.
- Dark: deeper midnight page (#070F20), lifted navy surfaces (#0F1B35), champagne primary (#D7B57E on navy text), ivory text, emerald lifted to #6FC2A5.
- Gold text on ivory fails contrast: gold is for fills, borders, icons and large marks; small gold text on light uses the darker #7D5F25 (>= 4.5:1). Contrast of the main text/background pairs is enforced by `src/styles/tokens.test.ts`.
- Light/dark/system switching is unchanged (`data-theme` + `dark` class, set before first paint in index.html).

## v4 logo
Flat vector, no gradients, crisp at 16px: a P whose bowl is a card carrying a gold EMV chip and a 4-point star, a gold swoosh ending in an arrow, and a pencil tip under the stem. Geometry is in `src/components/logoMark.ts` (single source for `Logo.tsx` and `scripts/brand/gen.ts`). `npm run gen:icons` regenerates the lockups, app icon, favicon, PWA (192/512/maskable), apple-touch, OG image and Capacitor/native icon sources. Wordmark: light = "Perk" navy + "Pilot" dark gold; dark = one-colour ivory/champagne.

## v4 layout
Desktop: sidebar grouped Home / Tools / Money. Mobile: bottom tab bar. 8px spacing rule, touch targets >= 44px, radius 12 (cards) / 8 (controls).

---
## Superseded v3 (historical, do not follow)

### (v3) PerkPilot brand — v3 "White, Blue & Burgundy": trust + efficiency, on stock Ant Design
Replaces docs/BRAND.md (navy/gold, oversized, heavily skinned). Visual reference: docs/brand/brand-board-v3.png (v3 board).
We are building a BRAND, not a product: the brand should attract on its own and signal TRUST and EFFICIENCY.

## Promise & personality
- Tagline: **Right card. Every time.** (secondary: "Trust. Efficiency. Nothing else.")
- Trust: honest numbers, sources shown, no ads/affiliate/selling data. Efficiency: one answer, one tap, nothing to learn. Warmth: plain words a kid could follow; never shames.
- Personality: a calm, sharp co-pilot. Quiet confidence, never loud.

## Colour — v3 "White, Blue & Burgundy" (Apple-style; board: docs/brand/brand-board-v3.png)
Apple recipe: neutral base, ONE action colour, small bright accents for meaning.
Light: page White #FFFFFF; Cloud #F5F5F7 (panels, sider, table headers); hairline #D2D2D7 / soft #E8E8ED; Ink #1D1D1F (text); Grey #6E6E73 (secondary, AA on white); **Blue #0071E3** = primary action colour for every button, link, focus ring, selected state (hover #0077ED, active #006EDB; link TEXT #0066CC for AA; selected bg #EAF3FF); **Burgundy #7B1E3A** (deep #5E1630) = brand: logo tile, wordmark "Pilot", the ONE answer panel per screen (white text, yellow eyebrow); **Sunshine #FFC83D** = the logo plane + at most one small highlight/tag per screen (text on yellow chips #6B4E00 on #FFF3CC); **Money green #248A3D** (soft #E6F4EA) only for earned amounts/success; Warning #C93400; Error #D70015; Info = blue.
Dark (Apple dark): page #000000; surface #1C1C1E; raised #2C2C2E; hairline #38383A; text #F5F5F7; muted #98989D; blue #2997FF (on-blue text #00152E); burgundy panel #5A1A2D with text #FFE9EF, burgundy text/accents on dark #E0607F; yellow #FFD60A; green #30D158; warning #FF9F0A; error #FF453A.
Rules: white first (most of each screen is white/Cloud); blue = tap me and nothing else is blue; burgundy = the answer/brand; yellow = a spark, never big; green = money back only. All pairs AA (axe both modes). No teal, no copper, no green chrome anywhere.
Logo: paper-plane mark — yellow plane on burgundy rounded square (primary); burgundy plane on white; burgundy plane on yellow. Wordmark: serif "Perk" Ink + "Pilot" burgundy (on dark: white + #E0607F).

## Type
Inter (self-hosted) for all UI at antd defaults: 14px body, 16px large, h1 28 / h2 22 / h3 18; tabular numbers. Serif (Source Serif 4, one weight 600, self-hosted via @fontsource) ONLY for the wordmark and the single answer headline ("Use your Amex Gold"). Remove other fonts.

## Shape & density (antd defaults)
Controls 32px (40px "large" only for the single primary action on mobile), radius 8 (cards) / 6 (controls), 1px hairline borders, almost no shadows, no gradients/glass/glow. The burgundy answer panel is the one "rich" element per screen.

## Logo
Paper-plane mark: yellow plane on a burgundy rounded square (primary), burgundy plane on white, burgundy plane on yellow (public/icons/icon*.svg). Wordmark: serif "Perk" (ink, white on dark) + "Pilot" (burgundy, #E0607F on dark). Favicon/PWA/native icons from the mark. See docs/brand/ for the SVG geometry in the board html (symbol #pl).

## UI rules
Use antd components as shipped: Layout+Sider+Menu (desktop), Drawer/Menu + bottom Tabs (mobile), Typography, Card, List, Descriptions, Statistic, Progress, Segmented, Tabs, Steps, Tour, Alert, Modal, Form, message/notification, Empty, Skeleton, Result, Collapse, Tag. Custom CSS only for tokens + small layout rules (< 250 lines total). Theme only via ConfigProvider tokens.

## Voice
Short, plain, a little warm, ELI5 (docs/UX-SPEC.md rules stay). Never: points, multiplier, optimize, redeem, missed.
