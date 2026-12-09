# Data sources and verification

All data lives in `public/data/*.json` and is validated by `npm run validate:data` (`scripts/validate-data.ts`: zod contract plus semantic checks). Facts only; descriptions are paraphrased, never copied.

## Valuation policy
- `pointValueCents` on a card is a conservative cents-per-point used for ranking; cash back is 1. `currencies.json` holds `cppLow` (floor, e.g. statement credit), `cppHigh` (strong transfer redemption) and `cppDefault` (policy value, roughly between the two but leaning conservative).
- Defaults: Membership Rewards 1.5, Ultimate Rewards 1.5 (Sapphire Preferred 1.25), Capital One 1.4, Citi ThankYou 1.3, Bilt 1.4, Wells Fargo/BoA/US Bank/Discover 1.0, Delta 1.1, United 1.2, AAdvantage 1.4, Southwest 1.3, Marriott 0.8, Hilton 0.5, Hyatt 1.7, IHG 0.5, Aeroplan 1.4, Atmos Rewards 1.4, Avios 1.3, JetBlue TrueBlue 1.3, Wyndham 0.9, Choice 0.6, PenFed 0.85, Navy Federal 1.0.
- Cash-back cards that earn transferable points (Freedom, Custom Cash) are valued at 1 cent; users who pool them with a premium card may get more.
- Sign-up bonus `estValueUsd` = amount x currency default cpp. Offers vary by applicant and time; they are indicative only.

## Verification table
Verified cards (searched 2026-12-06 against issuer pages plus at least one reputable second source; confidence `verified`): amex-platinum, amex-gold, amex-blue-cash-preferred, chase-sapphire-preferred, chase-sapphire-reserve, chase-freedom-unlimited, chase-freedom-flex, capital-one-venture-x, capital-one-venture, citi-strata-premier, discover-it-cash-back, wells-fargo-active-cash.

"Verified" confirms the annual fee, headline earn rates and main credits listed in the sources. Some secondary credits on verified cards (noted below) and sign-up offers come from training knowledge. Catalog expansion (searched 2026-12-09; 47 to 142 cards): 46 new cards are `verified` (annual fee and headline earn rates confirmed by web search against the issuer page or at least one reputable review dated 2026): amex-hilton-honors, amex-marriott-bevy, amex-business-platinum, amex-business-gold, amex-blue-business-plus, amex-blue-business-cash, amex-hilton-business, amex-delta-platinum-business, chase-united-quest, chase-world-of-hyatt-business, chase-ink-business-preferred, chase-ink-business-cash, chase-ink-business-unlimited, chase-ink-business-premier, chase-freedom-rise, chase-aeroplan, chase-disney-premier, capital-one-savor, capital-one-venture-x-business, capital-one-spark-cash-plus, capital-one-venture-business, capital-one-ventureone-business, capital-one-spark-cash-select, citi-strata, citi-strata-elite, citi-aadvantage-globe, citi-best-buy-visa, discover-it-chrome, wells-fargo-autograph-journey, boa-premium-rewards-elite, boa-atmos-ascent, boa-atmos-summit, usbank-smartly, amazon-prime-business-card, fidelity-rewards-visa, barclays-jetblue, barclays-jetblue-plus, paypal-cashback-mastercard, sams-club-mastercard, walmart-onepay-cashrewards, bilt-obsidian, navy-federal-cashrewards-plus, penfed-platinum-rewards, usaa-cashback-rewards-plus, alliant-cashback, pnc-cash-rewards. Wells Fargo Active Cash was re-checked the same day (sign-up bonus now $100 after $500 in 3 months).

All other cards are `from-training-needs-check` with lastVerified 2025-10-01 (best known date) and trigger a validator warning.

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
| wells-fargo-active-cash | verified | 2026-12-09 |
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
| amex-delta-blue | from-training-needs-check | 2025-10-01 |
| amex-hilton-honors | verified | 2026-12-09 |
| amex-marriott-bevy | verified | 2026-12-09 |
| amex-business-platinum | verified | 2026-12-09 |
| amex-business-gold | verified | 2026-12-09 |
| amex-blue-business-plus | verified | 2026-12-09 |
| amex-blue-business-cash | verified | 2026-12-09 |
| amex-hilton-business | verified | 2026-12-09 |
| amex-marriott-business | from-training-needs-check | 2025-10-01 |
| amex-delta-gold-business | from-training-needs-check | 2025-10-01 |
| amex-delta-platinum-business | verified | 2026-12-09 |
| amex-delta-reserve-business | from-training-needs-check | 2025-10-01 |
| chase-united-gateway | from-training-needs-check | 2025-10-01 |
| chase-united-quest | verified | 2026-12-09 |
| chase-united-club | from-training-needs-check | 2025-10-01 |
| chase-united-business | from-training-needs-check | 2025-10-01 |
| chase-southwest-premier | from-training-needs-check | 2025-10-01 |
| chase-southwest-performance-business | from-training-needs-check | 2025-10-01 |
| chase-southwest-premier-business | from-training-needs-check | 2025-10-01 |
| chase-world-of-hyatt-business | verified | 2026-12-09 |
| chase-ink-business-preferred | verified | 2026-12-09 |
| chase-ink-business-cash | verified | 2026-12-09 |
| chase-ink-business-unlimited | verified | 2026-12-09 |
| chase-ink-business-premier | verified | 2026-12-09 |
| chase-freedom-rise | verified | 2026-12-09 |
| chase-aeroplan | verified | 2026-12-09 |
| chase-disney-premier | verified | 2026-12-09 |
| chase-disney-visa | from-training-needs-check | 2025-10-01 |
| chase-amazon-visa | from-training-needs-check | 2025-10-01 |
| chase-marriott-bold | from-training-needs-check | 2025-10-01 |
| chase-british-airways | from-training-needs-check | 2025-10-01 |
| chase-instacart | from-training-needs-check | 2025-10-01 |
| chase-doordash | from-training-needs-check | 2025-10-01 |
| capital-one-savor | verified | 2026-12-09 |
| capital-one-quicksilverone | from-training-needs-check | 2025-10-01 |
| capital-one-ventureone | from-training-needs-check | 2025-10-01 |
| capital-one-venture-x-business | verified | 2026-12-09 |
| capital-one-spark-cash-plus | verified | 2026-12-09 |
| capital-one-venture-business | verified | 2026-12-09 |
| capital-one-ventureone-business | verified | 2026-12-09 |
| capital-one-spark-cash-select | verified | 2026-12-09 |
| citi-strata | verified | 2026-12-09 |
| citi-strata-elite | verified | 2026-12-09 |
| citi-aadvantage-globe | verified | 2026-12-09 |
| citi-aadvantage-mileup | from-training-needs-check | 2025-10-01 |
| citi-aadvantage-business | from-training-needs-check | 2025-10-01 |
| citi-costco-anywhere-business | from-training-needs-check | 2025-10-01 |
| citi-best-buy-visa | verified | 2026-12-09 |
| discover-it-chrome | verified | 2026-12-09 |
| wells-fargo-autograph-journey | verified | 2026-12-09 |
| wells-fargo-signify-business-cash | from-training-needs-check | 2025-10-01 |
| boa-travel-rewards | from-training-needs-check | 2025-10-01 |
| boa-premium-rewards-elite | verified | 2026-12-09 |
| boa-atmos-ascent | verified | 2026-12-09 |
| boa-atmos-summit | verified | 2026-12-09 |
| boa-business-unlimited-cash | from-training-needs-check | 2025-10-01 |
| boa-business-customized-cash | from-training-needs-check | 2025-10-01 |
| usbank-smartly | verified | 2026-12-09 |
| usbank-business-triple-cash | from-training-needs-check | 2025-10-01 |
| amazon-prime-business-card | verified | 2026-12-09 |
| fidelity-rewards-visa | verified | 2026-12-09 |
| barclays-jetblue | verified | 2026-12-09 |
| barclays-jetblue-plus | verified | 2026-12-09 |
| barclays-jetblue-premier | from-training-needs-check | 2025-10-01 |
| barclays-jetblue-business | from-training-needs-check | 2025-10-01 |
| paypal-cashback-mastercard | verified | 2026-12-09 |
| sams-club-mastercard | verified | 2026-12-09 |
| walmart-onepay-cashrewards | verified | 2026-12-09 |
| bilt-obsidian | verified | 2026-12-09 |
| sofi-credit-card | from-training-needs-check | 2025-10-01 |
| navy-federal-cashrewards-plus | verified | 2026-12-09 |
| navy-federal-more-rewards | from-training-needs-check | 2025-10-01 |
| navy-federal-flagship | from-training-needs-check | 2025-10-01 |
| navy-federal-go-rewards | from-training-needs-check | 2025-10-01 |
| penfed-platinum-rewards | verified | 2026-12-09 |
| penfed-power-cash | from-training-needs-check | 2025-10-01 |
| usaa-cashback-rewards-plus | verified | 2026-12-09 |
| usaa-preferred-cash | from-training-needs-check | 2025-10-01 |
| alliant-cashback | verified | 2026-12-09 |
| pnc-cash-rewards | verified | 2026-12-09 |
| pnc-cash-unlimited | from-training-needs-check | 2025-10-01 |
| truist-enjoy-cash | from-training-needs-check | 2025-10-01 |
| td-double-up | from-training-needs-check | 2025-10-01 |
| chase-aer-lingus | from-training-needs-check | 2025-10-01 |
| chase-iberia | from-training-needs-check | 2025-10-01 |
| chase-ihg-business | from-training-needs-check | 2025-10-01 |
| discover-it-student-chrome | from-training-needs-check | 2025-10-01 |
| discover-it-secured | from-training-needs-check | 2025-10-01 |
| discover-it-business | from-training-needs-check | 2025-10-01 |
| wells-fargo-choice-privileges | from-training-needs-check | 2025-10-01 |
| wells-fargo-choice-privileges-select | from-training-needs-check | 2025-10-01 |
| barclays-wyndham-earner-premier | from-training-needs-check | 2025-10-01 |
| boa-business-travel-rewards | from-training-needs-check | 2025-10-01 |
| upgrade-cash-rewards | from-training-needs-check | 2025-10-01 |
| citizens-cash-back-plus | from-training-needs-check | 2025-10-01 |

## Rotating categories
- Chase Freedom Flex Q4 2026: grocery (excl. Walmart/Target), dining, American Red Cross; confirmed from Chase. Q1 2027: groceries and select streaming per press reports; Chase announces on or about 2026-12-15, so this entry is provisional.
- Discover it Q4 2026: entertainment, restaurants, utilities. Q1 2027: grocery stores, home improvement, department stores (Capital One announcement). Activation required and not retroactive.

## Known gaps and uncertainties
- Amex Platinum: hotel $600, digital entertainment $25/mo, Uber Cash, Walmart+, Equinox, Oura and Global Entry amounts come from training; Resy $400, lululemon, CLEAR $219, airline $200 were corroborated. Saks credit ended 2026-07-01 and is omitted; Lufthansa lounge access ended 2026-10-01.
- Chase Sapphire Reserve: the $300 travel credit framing, DoorDash and other monthly credits were not confirmed; sign-up bonus (125,000) is from training. Sapphire Preferred sign-up: 75,000 standard, 100,000 limited offer seen since June 2026.
- Re-added on 2026-12-09: Capital One Savor (no-fee version; the old SavorOne entry is marked `closed-to-new` because it was renamed Savor in Oct 2024), United Quest, Fidelity Rewards Visa, Bilt Obsidian. Bilt Blue and Palladium reflect press reports of the 2026 Bilt 2.0 relaunch and are unverified.
- Still skipped: Target Circle Card and other closed-loop store cards (Amazon Store Card, Home Depot, Lowe's, Kohl's) because the schema needs a card network; Target Circle Mastercard (application status unclear). Kroger (U.S. Bank cards being converted Aug-Oct 2026), Verizon Visa and T-Mobile (rates not confirmed), Venmo Visa (rewards restructured Sept/Oct 2026, new tiers not confirmed), Wyndham Earner/Earner Plus/Earner Business (June 2026 refresh, new rates not confirmed), IHG One Rewards (ex-Traveler) card (2026 refresh rates not confirmed), Barclays AAdvantage Aviator cards (moving to Citi), Amazon Business Prime Amex (replaced by the U.S. Bank Prime Business Card for new applicants; status not confirmed), Capital One Walmart card (discontinued), X1 (closed), Uber card (none currently confirmed).
- Store-specific bonus rates (Walmart OnePay 5%, My Best Buy Visa 5%, PayPal 3%, Disney+ 5%, Instacart 5%, DoorDash 4%) are described in `applicationRules`, not modeled as earn categories, because the matching merchants code as general retail and a category entry would overstate the card everywhere. Amazon rates follow the existing Prime Visa convention (`online-shopping`).
- Partial earn data (only confirmed categories listed): Southwest Premier and Premier Business (Southwest only), JetBlue Premier, Wyndham Earner Premier, IHG One Rewards Business (IHG only; other 2026 rates not confirmed), Delta Reserve Business. Premium Rewards Elite credits are omitted (sources disagree on amounts). Amex Business Platinum Indeed, wireless, Hilton for Business credits and the Business Gold monthly credit come from training; airline, hotel and CLEAR credits were corroborated.
- Conflicting fees recorded at the most recent value: Southwest Performance Business $299 (older Chase pages show $199), Navy Federal Flagship $49 (some listings show $95), IHG Premier $150 / IHG Business $200 for applications from 2026-10-01.
- Hilton Honors Business: 5x applies to the first $100,000 of non-Hilton purchases per year, then 3x; recorded as baseEarn 5 with the cap in `applicationRules` (the schema has no cap on base earn). Blue Business Plus/Cash likewise (2x/2% on the first $50,000).
- Non-cash perks (free night certificates, companion certificates, lounge access, elite status) are not valued and are omitted from `benefits`.
- Apple Card issuer arrangements may be changing; check Apple.
- Foreign transaction fees and application rules for unverified cards are best known and should be checked.
- Transfer partner lists and ratios are from training and issuer pages; programs change them often.
- Merchant coding differs by issuer; merchant notes are guidance, not guarantees.
