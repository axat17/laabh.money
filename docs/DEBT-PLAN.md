# Debt & loans (v9)

A calm, typed-in-only debt section under More. Nothing connects to a bank or lender; everything stays on the device.

## Screens
| Route | What |
|---|---|
| `#/debts` | My debts: add/edit/remove (bottom sheet), totals, card gauges, reminders |
| `#/payoff` | Payoff plan: extra-per-month slider, Avalanche / Snowball / Minimums, order, chart, months table, "$100 more", balance-transfer what-if |
| `#/loans` | One calculator: Home, Car, Personal, Student, Card payoff. Compare toggle, extra payment, amortization, "Add this to My debts" |
| `#/learn`, `#/learn/<slug>` | 13 short explainers (`src/data/learn.json`, zod-checked by `validate:data`), each with one live example |

Home shows one small card only when debts exist. Nav: `src/app/debtNav.ts` (kept out of the first download).

## Formulas (`src/lib/debt/*`)
* Monthly rate r = APR / 12. Interest each month = round2(balance * r). All amounts rounded to cents each month.
* Level payment = P r / (1 - (1+r)^-n); 0% APR = P / n. Examples: $300,000 at 6.5% for 30 years = $1,896.20; $25,000 at 7% for 60 months = **$495.03** (the brief said $495.05; the exact figure is 495.02996).
* The last payment of a level loan absorbs the few cents/dollars of rounding so a 360-month loan ends in month 360.
* Payoff: total budget = all minimums (+ extra) stays constant, so a finished debt's minimum rolls to the next target (snowball effect). Within a month: interest accrues, minimums are paid, then leftover goes down the priority list (spilling over when a debt is cleared).
  * Avalanche: highest APR first; ties: smaller balance, then list order. Snowball: smallest balance first; ties: higher APR. Order is fixed from the starting balances. Minimums only: each debt pays its own minimum, no rollover, extra ignored (the baseline).
  * Cap 600 months; underwater debts (minimum <= first month's interest) trigger a warning with the amount to beat.
* Verdict: recommend Avalanche; if Snowball costs under $150 more or finishes in the same month, say "Snowball costs just $X more and gives faster wins".
* Balance transfer: fee = balance * fee%, added to the new balance; 0% for the intro months, then the new APR; same monthly payment. Compared on total cost (interest + fee).
* Home: PMI estimate 0.5% of the loan a year when down < 20%, charged until the balance reaches 80% of the price. Total cost = down + all payments + tax/insurance/HOA + PMI + closing costs. Car: sales tax on the price is added to the amount borrowed, down payment and trade-in come off. Student: simple interest during the grace period is added to the loan.
* Utilization bands: under 10% great, under 30% good, under 50% "a bit high", otherwise "high". Wording never shames.

## Assumptions to tell people
Monthly compounding; real cards compound daily, so results are close estimates. Taxes, fees and PMI are rough guesses. Not financial advice.

## Privacy
`debts` is an optional wallet field (no STATE_VERSION bump). Not in `SYNC_FIELDS`, stripped from `toRemoteData`/`fromRemoteData`, kept when the sync engine applies the account copy, never in secret links (`encodeWallet` skips it, `decodeWallet` drops it), and in the backup file only with the "Include my debts" box (default off). Reminders use the existing .ics file and local notifications. Tests: `src/lib/debt/privacy.test.ts`.

## UX decisions
Rule of 8 for all spacing/sizes (`debt.css`, checked by `grid8.test.ts`); one idea per card, one primary button per screen; the 4 key inputs first, the rest under "More details"/"Add more detail"; terms explained by a tiny "What's this?" popover linking to Learn; tabular figures; colours only from antd tokens so the palette applies automatically.
