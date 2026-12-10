# Design system

shadcn/ui + Tailwind CSS v4 with the v5 "plain" brand in [BRAND-V2.md](BRAND-V2.md). No Ant Design.

- Tokens: `src/styles/theme.css` only (CSS variables for light `:root` and `.dark`, mapped into Tailwind with `@theme inline`). Never hard-code colours in components.
- Primitives: shadcn components (Radix) in `src/components/ui`; `cn()` in `src/lib/utils.ts`. `src/components/kit.tsx` is a thin prop-compatible layer used by pages.
- Font: Inter only (no serif), self-hosted via @fontsource-variable/inter. Headings use `.h-display` (semibold, slightly tight).
- Colour tokens: `--primary`/`--brand` blue for actions, `--brand-text` for small blue text, `--success` green (money earned/done), `--warning` amber (approaching), `--destructive` red. No gold, gradients or glow. Radii 8-12px.
- Answer screens use one `AnswerPanel` (`src/components/blocks.tsx`): a white bordered card with a blue (or `tone="success"` green) left edge. One filled primary button per screen.
- Tables (Compare): real `<table>` with row headers, group header rows and a sticky first column, inside `.tablewrap` (scrolls sideways on narrow screens).
- Screenshots: `node e2e/shots.cjs [baseUrl] [outDir] [prefix]` writes the v12 set.
- App-specific pieces: `CardArt`, `Logo`, and wrappers in `src/components/common.tsx` and `blocks.tsx`.
- Icons: lucide-react, tree-shaken through `src/components/icons.ts`.
- Keep the first download small: lazy routes, no heavy libs in the entry chunk (budget 230 KB gzip).
- Plain-language rules: [UX-SPEC.md](UX-SPEC.md).
