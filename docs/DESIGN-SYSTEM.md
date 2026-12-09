# Design system

We use **stock Ant Design** with the brand in [BRAND-V2.md](BRAND-V2.md). Nothing else.

- Theme only through `ConfigProvider` tokens: `src/theme/palette.ts` (colours, fonts) and `src/theme/antdTheme.ts` (light and dark algorithms). Default antd density (14px text, 32px controls).
- Fonts: Inter (body) and Source Serif 4 600 (wordmark and the one answer headline per screen).
- Answer screens use one burgundy `AnswerPanel` (`src/components/blocks.tsx`, a nested dark-algorithm `ConfigProvider`). Yellow is the logo plus one small highlight per screen (the panel eyebrow). One primary (blue) button per screen.
- App-specific pieces only: `CardArt` (flat card tile), `Logo`, and small wrappers in `src/components/common.tsx` and `blocks.tsx` (Page, PageHeader, Block, Chip, BarList, toasts, Sheet).
- Custom CSS lives in `src/styles/index.css` (resets, sr-only, link underline, overflow and print rules) and `src/theme/fonts.css`. Keep the total under 250 lines.
- Keep the first download small: import antd per component, keep Menu, Drawer, Modal, Card, List and Typography out of the entry chunk (lazy routes, `app/NavMenu.tsx`).
- Plain-language rules: [UX-SPEC.md](UX-SPEC.md).
