# PerkPilot brand (luxury, plain-spoken)

**Name:** PerkPilot. **Domain:** https://perkpilot.app. **Tagline:** "Your cards, flown right." Secondary: "Know which card to use. Never waste a perk."
**Personality:** a calm private-banking concierge / first-class cabin — confident, quiet, precise, warm. Luxury through restraint, never through jargon: every sentence still follows docs/UX-SPEC.md (5th-grade words, dollars not multipliers, one primary action per screen).

## Visual language
- **Palette** (light / dark, all WCAG AA):
  - Ink navy `#0B1426` (primary text / dark surfaces), Midnight `#111C33`, Slate text `#475569`.
  - **Champagne gold** accent `#C9A45C` (hover `#B8913F`, soft `#F5EBD7`) — used sparingly: primary buttons, highlights, active tab, key numbers.
  - Ivory background `#FAF8F3`, surface `#FFFFFF`, hairline borders `#E8E2D6`.
  - Success emerald `#0F7B5F`, warning amber `#B7791F`, danger `#B42318`, info `#1D4ED8`.
  - Dark mode: background `#070D1A`, surface `#0F1830`, gold `#D8B66E`, text `#F1ECE2`.
- **Type:** headings in a refined serif (self-hosted via @fontsource, e.g. **Fraunces** or **Playfair Display** variable, latin subset only), body/UI in **Inter** (self-hosted @fontsource/inter variable) with tabular numbers for money. No Google Fonts CDN (no external requests).
- **Shape & depth:** 12–16px radii, hairline borders, soft long shadows, generous whitespace, thin gold rules/dividers, subtle grain/sheen only on card art.
- **Logo:** monogram "P" with a small aviator wing / compass needle, gold on navy (SVG, generated in-repo); wordmark "PerkPilot" in the serif.
- **Iconography:** lucide line icons, 1.5px stroke, gold for active states.
- **Motion:** slow, smooth (200–320ms), no bounce; respect reduced motion.
- **Card art:** keep the realistic metal/plastic card art (cardStyles.ts); present cards on navy velvet-like surfaces in hero areas.

## Ant Design implementation
- `antd` (latest) + `@ant-design/icons` not required (keep lucide). Global `ConfigProvider` theme: `token.colorPrimary` = gold for primary actions on navy, or navy primary with gold accents — choose the variant that keeps AA contrast for button text; `fontFamily` Inter, `borderRadius` 12, `colorBgLayout` ivory; `algorithm` light/dark via user setting + prefers-color-scheme; component tokens for Button (height 48 for primary), Card, Tabs, Segmented, Drawer, Modal, Input (48px), Tag, Progress, Steps, Timeline, List, Result, Empty, Skeleton, Statistic, Form, Checkbox, Switch, Notification/Message (undo), Tour (first-run walkthrough).
- Mobile: custom bottom tab bar (antd styled), Drawer placement="bottom" as sheets, large titles; desktop: Layout + Sider.
- Bundle: tree-shaken antd, lazy routes; initial JS budget ≤ 230 KB gz.
