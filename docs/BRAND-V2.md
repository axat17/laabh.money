# PerkPilot brand v2 — "Harbor Teal & Copper": trust + efficiency, on stock Ant Design
Replaces docs/BRAND.md (navy/gold, oversized, heavily skinned). Visual reference: docs/brand/brand-board-v2.png (+ .html with exact values).
We are building a BRAND, not a product: the brand should attract on its own and signal TRUST and EFFICIENCY.

## Promise & personality
- Tagline: **Right card. Every time.** (secondary: "Trust. Efficiency. Nothing else.")
- Trust: honest numbers, sources shown, no ads/affiliate/selling data. Efficiency: one answer, one tap, nothing to learn. Warmth: plain words a kid could follow; never shames.
- Personality: a calm, sharp co-pilot. Quiet confidence, never loud.

## Colour (light)
Harbor Teal #0F3D3E (primary: buttons, hero/answer panel, links, logo tile) · hover #16595A · Copper #C27A2C (the "perk": logo mark, one highlight/secondary CTA per screen; text-safe on ivory only as #9A5C17) · Copper soft #F6E7CF · Ivory #FAF6EE (page) · Sand #F2EBDD (panels/secondary surface) · White #FFFFFF (cards) · Border #E6DDCB · Earn green #1F8A5B (money back, success; soft #E3F1E9) · Ink #14201F (text) · Muted #5E6B68 · Warning #B7791F · Error #B42318 · Info = teal.
## Colour (dark)
Page #0A1B1C · surface #112728 · raised #17302F · border #234241 · text #F4EFE4 · muted #A9B8B3 · primary #3FA9A0 (on-primary text #08201F) · copper #E09A4A · earn green #3DBE88.
All text/background pairs must meet WCAG AA (check with axe in e2e, both modes).

## Type
Inter (self-hosted) for all UI at antd defaults: 14px body, 16px large, h1 28 / h2 22 / h3 18; tabular numbers. Serif (Source Serif 4, one weight 600, self-hosted via @fontsource) ONLY for the wordmark and the single answer headline ("Use your Amex Gold"). Remove other fonts.

## Shape & density (antd defaults)
Controls 32px (40px "large" only for the single primary action on mobile), radius 8 (cards) / 6 (controls), 1px hairline borders, almost no shadows, no gradients/glass/glow. Teal answer panel is the one "rich" element per screen.

## Logo
Paper-plane mark: copper plane on a Harbor Teal rounded square (primary), teal plane on ivory (light), teal plane on copper (alt). Wordmark: serif "Perk" (ivory/ink) + "Pilot" (copper on dark, teal on light). Favicon/PWA/native icons from the mark. See docs/brand/ for the SVG geometry in the board html (symbol #pl).

## UI rules
Use antd components as shipped: Layout+Sider+Menu (desktop), Drawer/Menu + bottom Tabs (mobile), Typography, Card, List, Descriptions, Statistic, Progress, Segmented, Tabs, Steps, Tour, Alert, Modal, Form, message/notification, Empty, Skeleton, Result, Collapse, Tag. Custom CSS only for tokens + small layout rules (< 250 lines total). Theme only via ConfigProvider tokens.

## Voice
Short, plain, a little warm, ELI5 (docs/UX-SPEC.md rules stay). Never: points, multiplier, optimize, redeem, missed.
