# Data sources and verification

All data lives in `public/data/*.json` and is validated by `npm run validate:data` (`scripts/validate-data.ts`: zod contract plus semantic checks). Facts only; descriptions are paraphrased, never copied.

## Valuation policy
- `pointValueCents` on a card is a conservative cents-per-point used for ranking; cash back is 1. `currencies.json` holds `cppLow` (floor, e.g. statement credit), `cppHigh` (strong transfer redemption) and `cppDefault` (policy value, roughly between the two but leaning conservative).
- Defaults: Membership Rewards 1.5, Ultimate Rewards 1.5 (Sapphire Preferred 1.25), Capital One 1.4, Citi ThankYou 1.3, Bilt 1.4, Wells Fargo/BoA/US Bank/Discover 1.0, Delta 1.1, United 1.2, AAdvantage 1.4, Southwest 1.3, Marriott 0.8, Hilton 0.5, Hyatt 1.7, IHG 0.5.
- Cash-back cards that earn transferable points (Freedom, Custom Cash) are valued at 1 cent; users who pool them with a premium card may get more.
- Sign-up bonus `estValueUsd` = amount x currency default cpp. Offers vary by applicant and time; they are indicative only.

## Verification table
Verified cards (searched 2026-12-06 against issuer pages plus at least one reputable second source; confidence `verified`): amex-platinum, amex-gold, amex-blue-cash-preferred, chase-sapphire-preferred, chase-sapphire-reserve, chase-freedom-unlimited, chase-freedom-flex, capital-one-venture-x, capital-one-venture, citi-strata-premier, discover-it-cash-back, wells-fargo-active-cash.

"Verified" confirms the annual fee, headline earn rates and main credits listed in the sources. Some secondary credits on verified cards (noted below) and sign-up offers come from training knowledge. All other cards are `from-training-needs-check` with lastVerified 2025-10-01 (best known date) and trigger a validator warning.

| card | confidence | lastVerified |
|---|---|---|
| amex-platinum | verified | 2026-12-06 |
| amex-gold | verified | 2026-12-06 |
| amex-green | from-training-needs-check | 2025-10-01 |
| amex-blue-cash-preferred | verified | 2026-12-06 |
| amex-blue-cash-everyday | from-training-needs-check | 2025-10-01 |
| amex-delta-gold | from-training-needs-check | 2025-10-01 |
| amex-delta-platinum | from-training-needs-check | 2025-10-01 |
| amex-delta-reserve | from-training-needs-check | 2025-10-01 |
| amex-hilton-surpass | from-training-needs-check | 2025-10-01 |
| amex-hilton-aspire | from-training-needs-check | 2025-10-01 |
| amex-marriott-brilliant | from-training-needs-check | 2025-10-01 |
| chase-sapphire-preferred | verified | 2026-12-06 |
| chase-sapphire-reserve | verified | 2026-12-06 |
| chase-freedom-unlimited | verified | 2026-12-06 |
| chase-freedom-flex | verified | 2026-12-06 |
| chase-united-explorer | from-training-needs-check | 2025-10-01 |
| chase-southwest-plus | from-training-needs-check | 2025-10-01 |
| chase-southwest-priority | from-training-needs-check | 2025-10-01 |
| chase-ihg-premier | from-training-needs-check | 2025-10-01 |
| chase-marriott-boundless | from-training-needs-check | 2025-10-01 |
| chase-world-of-hyatt | from-training-needs-check | 2025-10-01 |
| capital-one-venture-x | verified | 2026-12-06 |
| capital-one-venture | verified | 2026-12-06 |
| capital-one-savorone | from-training-needs-check | 2025-10-01 |
| capital-one-quicksilver | from-training-needs-check | 2025-10-01 |
| citi-strata-premier | verified | 2026-12-06 |
| citi-double-cash | from-training-needs-check | 2025-10-01 |
| citi-custom-cash | from-training-needs-check | 2025-10-01 |
| citi-costco-anywhere | from-training-needs-check | 2025-10-01 |
| citi-aadvantage-platinum-select | from-training-needs-check | 2025-10-01 |
| citi-aadvantage-executive | from-training-needs-check | 2025-10-01 |
| discover-it-cash-back | verified | 2026-12-06 |
| discover-it-miles | from-training-needs-check | 2025-10-01 |
| wells-fargo-active-cash | verified | 2026-12-06 |
| wells-fargo-autograph | from-training-needs-check | 2025-10-01 |
| boa-customized-cash | from-training-needs-check | 2025-10-01 |
| boa-unlimited-cash | from-training-needs-check | 2025-10-01 |
| boa-premium-rewards | from-training-needs-check | 2025-10-01 |
| usbank-altitude-go | from-training-needs-check | 2025-10-01 |
| usbank-altitude-connect | from-training-needs-check | 2025-10-01 |
| usbank-altitude-reserve | from-training-needs-check | 2025-10-01 |
| usbank-cash-plus | from-training-needs-check | 2025-10-01 |
| apple-card | from-training-needs-check | 2025-10-01 |
| bilt-blue | from-training-needs-check | 2025-10-01 |
| bilt-palladium | from-training-needs-check | 2025-10-01 |
| amazon-prime-visa | from-training-needs-check | 2025-10-01 |
| robinhood-gold-card | from-training-needs-check | 2025-10-01 |

## Rotating categories
- Chase Freedom Flex Q4 2026: grocery (excl. Walmart/Target), dining, American Red Cross; confirmed from Chase. Q1 2027: groceries and select streaming per press reports; Chase announces on or about 2026-12-15, so this entry is provisional.
- Discover it Q4 2026: entertainment, restaurants, utilities. Q1 2027: grocery stores, home improvement, department stores (Capital One announcement). Activation required and not retroactive.

## Known gaps and uncertainties
- Amex Platinum: hotel $600, digital entertainment $25/mo, Uber Cash, Walmart+, Equinox, Oura and Global Entry amounts come from training; Resy $400, lululemon, CLEAR $219, airline $200 were corroborated. Saks credit ended 2026-07-01 and is omitted; Lufthansa lounge access ended 2026-10-01.
- Chase Sapphire Reserve: the $300 travel credit framing, DoorDash and other monthly credits were not confirmed; sign-up bonus (125,000) is from training. Sapphire Preferred sign-up: 75,000 standard, 100,000 limited offer seen since June 2026.
- Cards skipped for low confidence: Chase United Quest, Capital One Savor (annual-fee version closed), Target RedCard, Fidelity Rewards, Bilt Obsidian. Bilt Blue and Palladium reflect press reports of the 2026 Bilt 2.0 relaunch and are unverified.
- Non-cash perks (free night certificates, companion certificates, lounge access, elite status) are not valued and are omitted from `benefits`.
- Apple Card issuer arrangements may be changing; check Apple.
- Foreign transaction fees and application rules for unverified cards are best known and should be checked.
- Transfer partner lists and ratios are from training and issuer pages; programs change them often.
- Merchant coding differs by issuer; merchant notes are guidance, not guarantees.
