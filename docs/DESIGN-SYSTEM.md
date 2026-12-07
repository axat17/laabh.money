# Laabh Design System v3 — "premium fintech, plain words"

Goal: the polish and trust of Apple Wallet / Stripe / Monzo / Linear, with the **plain-language, 3-tap simplicity of docs/UX-SPEC.md (still binding: copy rules, banned words, one primary action per screen, 3 main tabs + More)**. Enterprise-grade = consistent system, real states (loading/empty/error/offline), accessibility, motion, responsive app shell — not more features or denser jargon.

## 1. Foundations (CSS custom properties in `src/styles/tokens.css`)
- **Color** (light / dark, all AA):
  - Neutrals: slate scale `--n-0 … --n-950` (bg `#F8FAFC`/`#0B1020`, surface `#FFFFFF`/`#121833`, border `#E2E8F0`/`#243055`).
  - Brand: indigo `--brand-600 #4338CA`, `--brand-700 #3730A3`, `--brand-50`. Accent saffron `--accent-500 #F59E0B` used sparingly (highlights, "free money").
  - Semantic: success `#059669`, warning `#D97706`, danger `#DC2626`, info `#0284C7` with 50/100 tints.
- **Type**: system UI stack (`-apple-system, Inter, Segoe UI, Roboto, sans-serif`); scale 12/14/16/18/20/24/30/36/48; weights 400/500/600/700; `font-variant-numeric: tabular-nums` for all money; line-height 1.5 body, 1.15 display. Base 16px desktop / 17px mobile; never below 14px.
- **Space**: 4px grid (`--s-1`=4 … `--s-16`=64). **Radius**: 6/10/14/20/28, pill. **Elevation**: 4 levels of soft layered shadows (`--e-1 … --e-4`), dark mode uses borders + subtle glow instead.
- **Motion**: 120/200/320ms, `cubic-bezier(.2,.8,.2,1)`; all disabled under `prefers-reduced-motion`.
- **Layout**: content max 1200px; 12-col grid desktop, 8-col tablet, 4-col mobile; safe-area insets on iOS.

## 2. Iconography
- Replace ALL emoji in UI chrome with a consistent SVG line-icon set: use `lucide-react` (tree-shaken). Category icons: ShoppingCart, UtensilsCrossed, Fuel, Plane, BedDouble, CarTaxiFront, Package, Pill, Tv, Receipt, Store, Shapes. Nav: CreditCard, Sparkles/Search, Gift, LayoutGrid.
- Icons sit in tinted rounded "icon tiles" (40/48px) with category-specific soft colors.

## 3. Card art (the hero visual)
- `src/lib/cardStyles.ts`: hand-tuned styles for the top ~25 cards (Platinum = brushed silver metal, Gold = warm gold metal, Rose/Green variants, Sapphire Preferred = deep blue, Sapphire Reserve = dark navy metal, Venture X = black metal, Freedom = light blue, Discover = orange, Apple = white titanium, Bilt = black, etc.), fallback generated from `imageHue`.
- Realistic composition: 1.586 aspect ratio, subtle noise/sheen gradient, EMV chip SVG, contactless SVG, issuer wordmark text, card short name, network mark drawn as simple SVG/text (VISA, Mastercard circles, AMEX box, Discover). No real logos/trademarked images — stylised text only.
- Sizes sm (64w) / md (180w) / lg (320w); hover tilt/lift on desktop (disabled reduced-motion).

## 4. App shell
- **Desktop ≥1024px**: left sidebar (logo, 3 main items + More items as a secondary group, "Save a backup" status at bottom), top bar with page title + global search (⌘K / Ctrl+K command palette: jump to card, category, store, page).
- **Tablet**: collapsible rail sidebar.
- **Mobile**: large-title header that condenses on scroll, bottom tab bar (SVG icons + labels, active pill), bottom sheets instead of modals, sticky primary action above tab bar when relevant.
- Skip link, landmarks, focus-visible rings (2px brand + offset).

## 5. Component library (`src/ui/`)
Button (primary/secondary/ghost/danger; sm/md/lg; loading), IconButton, Chip/FilterChip, SegmentedControl, Surface/Card (with header/footer slots), Stat (label, big number, delta, helper), ProgressBar, ProgressRing, Badge, Toast (stacked, above tab bar, with undo), Sheet/Dialog (focus trap, Esc, swipe-down on mobile), Menu (overflow "⋯" with Remove/See details), Tabs, Accordion/Disclosure, EmptyState (inline SVG illustration + title + text + action), Skeleton, Tooltip (also tap-accessible; never the only place info lives), Combobox (card search with card art thumbnails, keyboard nav, recent picks), Timeline, BarCompare (horizontal bars for "$ back per $100" comparisons), CommandPalette. Each component: typed props, accessible roles, dark mode, unit/interaction tests where logic exists. Add `/#/styleguide` route (hidden from nav) rendering every component and state for review.

## 6. Key screens (apply system; keep UX-SPEC copy rules)
- **Home (has cards) = dashboard**: greeting + date; hero Surface "This month" with ProgressRing (used vs available THIS MONTH — fix the bug where the yearly remainder was shown as "this month"), the next deadline with countdown ("Uber money ends in 24 days"), primary action "See my free money". Wallet carousel (card art md, snap scroll on mobile, grid on desktop; remove via ⋯ menu, not floating ×). "Which card?" quick tiles (top 6 categories as icon tiles → direct answers). "Coming up" timeline (next 5 deadlines). Year summary Stat row (used this year, still to use this year, yearly fees) with plain labels. Tip card.
- **Home (no cards) = onboarding**: clean hero, 3-step stepper, Combobox with card art results, popular cards as art grid with bank filter chips, trust row (Free · No sign-up · Stays on your device) with icons.
- **Which card?**: search + category icon grid; answer = result Surface with lg card art, "Use your X", big "$6 back per $100", BarCompare of all wallet cards, plain caveats in an info callout, "Why?" disclosure.
- **Free money**: summary header (ProgressBar this year, this month amount), FilterChips by card, sections by deadline with Timeline styling, rows with card art sm, amount, how-to, check toggle with satisfying micro-animation + toast undo, done section collapsed; calendar-reminder action.
- **Card page**: lg art hero, verdict Stat, earn list as icon rows with "$ per $100", free-money list, details accordion, data-freshness badge.
- **More / tools / content pages**: same system, consistent page headers, Surfaces, empty states.
- Loading: Skeletons matching layout. Error: friendly EmptyState with retry. Offline: banner.

## 7. PWA & polish
- `manifest.webmanifest`, SVG + PNG icons (generated, simple "L" monogram on brand gradient), favicon, `theme-color` (light/dark), Apple touch icon, OG/Twitter share image (static PNG generated at build or committed), offline service worker caching app shell + data (hand-written, versioned, network-first for data).
- Page titles per route; meta description.

## 8. Quality bar
- WCAG 2.2 AA (axe zero serious/critical), keyboard complete, 44px+ targets, no horizontal scroll at 320px.
- Visual consistency: no ad-hoc colors/sizes outside tokens (grep check in CI for hex colors outside tokens.css).
- Performance: initial JS ≤ 150 KB gz (lazy-load tools/styleguide; lucide per-icon imports), CLS ~0 (skeletons sized), fonts: system only.
