# Design system

shadcn/ui + Tailwind CSS v4 with the v4 brand in [BRAND-V2.md](BRAND-V2.md). No Ant Design.

- Tokens: `src/styles/theme.css` only (CSS variables for light `:root` and `.dark`, mapped into Tailwind with `@theme inline`). Never hard-code colours in components.
- Primitives: shadcn components (Radix) in `src/components/ui`; `cn()` in `src/lib/utils.ts`. `src/components/kit.tsx` is a thin prop-compatible layer used by pages.
- Fonts: Inter (body) and Source Serif 4 600 (wordmark and the one answer headline per screen), self-hosted via @fontsource.
- Answer screens use one navy `AnswerPanel` (`src/components/blocks.tsx`, `.pp-panel`). Gold is for fills, borders, icons; small gold text uses `--gold-text`. One filled primary button per screen.
- App-specific pieces: `CardArt`, `Logo`, and wrappers in `src/components/common.tsx` and `blocks.tsx`.
- Icons: lucide-react, tree-shaken through `src/components/icons.ts`.
- Keep the first download small: lazy routes, no heavy libs in the entry chunk (budget 230 KB gzip).
- Plain-language rules: [UX-SPEC.md](UX-SPEC.md).
