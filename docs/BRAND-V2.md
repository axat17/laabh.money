# PerkPilot brand v2 — "Quiet luxury, built on stock Ant Design"
Replaces docs/BRAND.md (navy/gold, oversized, heavily skinned). See docs/brand/brand-board-v2.png.

Principles: simple, sophisticated, instantly understood. Restraint = luxury. If antd already does it, use antd as-is.

- Colour (five only): Ink #111214, Stone #F6F4F0 (page), White (cards), Money green #0B6B4F (means "you earn"/success/primary action accent), Brass #A8895A (logo + at most one highlight per screen). Dark mode: ink page #0E0F11, surface #17181B, text #F1EFEA, green #3FB68B, brass #C4A574. Borders #E4E0D8.
- Type: Inter (self-hosted) for all UI at antd defaults: 14px body, 16 large body, h1 28, h2 22, h3 18. Serif (Source Serif 4, self-hosted, one weight 600) ONLY for the wordmark and the one answer headline ("Use your Amex Gold").
- Shape: antd default density — controls 32px (40px "large" only for the one primary action on mobile), radius 8 (cards) / 6 (controls), 1px hairline borders, almost no shadows, no gradients, no glassy effects.
- Logo: ink rounded square with a brass paper-plane mark + wordmark "Perk" ink / "Pilot" green in serif. Tagline "Your cards, flown right."
- Layout: antd Layout + Sider/Menu on desktop, Menu in Drawer + bottom Tabs on mobile; PageHeader as antd Typography.Title + Breadcrumb; lists = antd List/Descriptions; numbers = Statistic; progress = Progress; filters = Segmented/Tabs; feedback = Alert/message/Modal; forms = Form. No custom CSS besides tokens + a few layout rules (target < 250 lines total).
- Voice: short, plain, a little warm, ELI5 (docs/UX-SPEC.md rules stay). Never: points, multiplier, optimize, redeem, missed.
