# Design system

The app is built with [Ionic](https://ionicframework.com) (`@ionic/react`, always the iPhone look) and follows Apple's design patterns: big page titles, grouped lists, sheets, a tab bar on phones and a sidebar on wide screens. **The library does the work; we write almost no CSS.**

- **Pages use only `src/ui`** (thin names over stock Ionic parts), `src/ui/icons.tsx` (Ionicons) and `src/components/common.tsx` (Page, PageHeader, Section, EmptyState, Details, LinkButton, toasts, NumField, BarList). Don't import `@ionic/react` in a page unless the kit has nothing for it.
- **One stylesheet:** `src/ui/ui.css`. It sets Apple's grouped-page colors, text sizes, spacing, the keyboard focus ring and printing. Keep it small. In pages, inline `style` is for layout only (flex, gaps, widths), never colors.
- **Light and dark:** `src/theme/mode.ts` switches one class (`ion-palette-dark`), saved under `perkpilot.theme`. `index.html` sets it before the first paint.
- **Font:** the device's own system font. No font downloads.
- **Forms:** `TextField` (`select` turns it into a pick-one box), `SearchPick` for type-and-pick, `Switch`, `Checkbox`, `Segment` for 2 to 5 choices.
- **Page scrolling** happens inside `ion-content`, not the window. `#main` is the page's own box.
- **Charts:** `@mui/x-charts`, only in `src/features/calc/CalcCharts.tsx`, loaded when needed. That is the only reason `@mui/material` is installed.
- **Unit tests** use plain HTML stand-ins for Ionic (`src/test/ionic.tsx`); the e2e checks run the real thing.
- **Contrast and labels:** axe runs on every page, light and dark, in `e2e/a11y-check.cjs`.
- **Bundle budget:** first download at most 310 KB gzip (entry chunk). `trimIonic` in `vite.config.ts` keeps unused Ionic parts and the Android styles out. Routes, the map and the charts load on demand.
- Plain-language rules: [UX-SPEC.md](UX-SPEC.md).
