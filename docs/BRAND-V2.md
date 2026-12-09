# PerkPilot brand — v3 "White, Blue & Burgundy": trust + efficiency, on stock Ant Design
Replaces docs/BRAND.md (navy/gold, oversized, heavily skinned). Visual reference: docs/brand/brand-board-v3.png (v3 board).
We are building a BRAND, not a product: the brand should attract on its own and signal TRUST and EFFICIENCY.

## Promise & personality
- Tagline: **Right card. Every time.** (secondary: "Trust. Efficiency. Nothing else.")
- Trust: honest numbers, sources shown, no ads/affiliate/selling data. Efficiency: one answer, one tap, nothing to learn. Warmth: plain words a kid could follow; never shames.
- Personality: a calm, sharp co-pilot. Quiet confidence, never loud.

## Colour — v3 "White, Blue & Burgundy" (Apple-style; supersedes the teal/copper values; board: docs/brand/brand-board-v3.png)
Apple recipe: neutral base, ONE action colour, small bright accents for meaning.
Light: page White #FFFFFF; Cloud #F5F5F7 (panels, sider, table headers); hairline #D2D2D7 / soft #E8E8ED; Ink #1D1D1F (text); Grey #6E6E73 (secondary, AA on white); **Blue #0071E3** = primary action colour for every button, link, focus ring, selected state (hover #0077ED, active #006EDB; link TEXT #0066CC for AA; selected bg #EAF3FF); **Burgundy #7B1E3A** (deep #5E1630) = brand: logo tile, wordmark "Pilot", the ONE answer panel per screen (white text, yellow eyebrow); **Sunshine #FFC83D** = the logo plane + at most one small highlight/tag per screen (text on yellow chips #6B4E00 on #FFF3CC); **Money green #248A3D** (soft #E6F4EA) only for earned amounts/success; Warning #C93400; Error #D70015; Info = blue.
Dark (Apple dark): page #000000; surface #1C1C1E; raised #2C2C2E; hairline #38383A; text #F5F5F7; muted #98989D; blue #2997FF (on-blue text #00152E); burgundy panel #5A1A2D with text #FFE9EF, burgundy text/accents on dark #E0607F; yellow #FFD60A; green #30D158; warning #FF9F0A; error #FF453A.
Rules: white first (most of each screen is white/Cloud); blue = tap me and nothing else is blue; burgundy = the answer/brand; yellow = a spark, never big; green = money back only. All pairs AA (axe both modes). No teal, no copper, no green chrome anywhere.
Logo: paper-plane mark — yellow plane on burgundy rounded square (primary); burgundy plane on white; burgundy plane on yellow. Wordmark: serif "Perk" Ink + "Pilot" burgundy (on dark: white + #E0607F).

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
