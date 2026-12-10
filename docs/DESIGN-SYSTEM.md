# Design system

MUI (`@mui/material`) as the component library, with PerkPilot's own brand ("plain on MUI", [BRAND-V2.md](BRAND-V2.md) v6) expressed **only through the theme**. No Ant Design, Tailwind, shadcn or Radix.

- **Theme-only rule:** all colour, type, shape and component defaults live in `src/theme/theme.ts` (`createTheme`, light and dark colour schemes, CSS variables). Components never hard-code colours; they use stock MUI components with palette keys (`primary.main`, `text.secondary`, `success.main` ...) and minimal `sx` for spacing and layout. No `.css` files in `src` (print and focus-ring rules are theme overrides).
- **Modes:** `AppTheme` (ThemeProvider + CssBaseline) with system / light / dark, saved under `perkpilot.theme`; `src/theme/mode.ts` wraps `useColorScheme`. `index.html` sets `data-mui-color-scheme` before first paint.
- **Font:** Figtree only, self-hosted via `@fontsource/figtree` (no external font requests).
- **Icons:** `@mui/icons-material`, always path imports (`@mui/icons-material/Add`), never the barrel.
- **Components:** stock MUI. Thin helpers only: `src/components/common.tsx` (Page, PageHeader, Section, EmptyState, Details, LinkButton, toasts, NumField, BarList) and `src/features/tools/shared.tsx`. App-specific pieces: `CardArt`, `Logo`.
- **Answer screens:** the Which card answer is one solid primary card (the only bold surface). One contained button per screen.
- **Tables (Compare, debt schedules):** real MUI `Table` with row headers and group header rows, inside a scrollable `TableContainer`.
- **Contrast:** `src/theme/theme.test.ts` checks every text/background pair in both schemes (AA); axe runs in `e2e/a11y-check.cjs` (light and dark).
- **Bundle budget:** initial JS <= 290 KB gzip (entry chunk). Routes are `React.lazy`; the map is its own lazy chunk.
- Screenshots: `node e2e/shots.cjs [baseUrl] [outDir] [prefix]` writes the v13 set.
- Plain-language rules: [UX-SPEC.md](UX-SPEC.md).
