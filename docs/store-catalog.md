# Store catalog

`public/data/merchants.json` is **generated**. Don't edit it by hand; edit the inputs in `scripts/catalog/` and rebuild.

## Sources

| Source | What it gives | License |
|---|---|---|
| `scripts/catalog/curated.json` | Hand-curated stores with card caveat notes and per-card overrides (the original 121 entries). **Always wins.** | Laabh |
| `scripts/catalog/regional-grocers.json` | Ethnic and regional grocers that must be there even if NSI lacks them (Patel Brothers, Apna Bazar, H Mart, 99 Ranch, Fiesta Mart, Vallarta, Cardenas, ...). They get the note "Usually counts as a grocery store, but some smaller shops may not." | Laabh |
| [name-suggestion-index](https://github.com/osmlab/name-suggestion-index) (NSI), `dist/json/nsi.json` | Brand names, alternate spellings (`matchNames`) and OpenStreetMap tags for chains. We use brands whose `locationSet` includes the US, a US state/region, or Northern America (`021`), plus worldwide brands (`001`/`019`) unless they exclude the US. | BSD-3-Clause |

**Attribution.** Store names and categories come in part from the name-suggestion-index, © the name-suggestion-index contributors, BSD-3-Clause
(https://github.com/osmlab/name-suggestion-index/blob/main/LICENSE.md). NSI is built from OpenStreetMap tagging conventions; OpenStreetMap data is
© OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright). We only use NSI's brand list, not OSM map data. Keep this credit on
the site's About/credits page.

## Build

```sh
mkdir -p .staging/nsi
npm pack name-suggestion-index --pack-destination .staging/nsi
tar xzf .staging/nsi/name-suggestion-index-*.tgz -C .staging/nsi
npx tsx scripts/catalog/build-merchants.ts --nsi .staging/nsi/package/dist/json/nsi.json
npx vitest run scripts/catalog && npm run validate:data
```

Options: `--check` (print the summary, write nothing), `--summary <file>` (markdown summary), `--split-over-kb 400`, `--budget-kb 250`.
The output is deterministic (sorted by name, one store per line) so the weekly PR diff only shows real changes.

The workflow `.github/workflows/catalog.yml` runs this every Monday (and on demand, optionally pinned to an NSI version) and opens a
`bot/store-catalog` PR labelled `data-review`.

## Files and size

While the whole catalog is at most 400 KB raw, everything is in `public/data/merchants.json` (currently about 3,100 stores, ~275 KB raw,
~40 KB gzipped) and there is no second file.

If it grows past 400 KB, the build splits it:

- `merchants.json`: curated + regional grocers + the strongest NSI brands (supermarkets, gas, drugstores, warehouse clubs, dining, hotels,
  car rental, cinemas, telecom, big-box/department/dollar stores; US-wide brands rank above single-state ones), capped at `--budget-kb`.
- `merchants-more.json`: the long tail (clothing, beauty, auto services, worldwide-only brands, ...). **Same schema** (`MerchantsFile`,
  an array of `Merchant`), no name appears in both files.

UI contract for the split case: keep loading `merchants.json` at startup; fetch `merchants-more.json` lazily (first time the store search
gets a query with no good match, or when the search box gains focus), parse it with `MerchantsFile`, ignore a 404 (the file only exists
when split), and append it to the merchant list. `scripts/validate-data.ts` should validate it the same way as `merchants.json` when present.

## Mapping (OSM tag → Laabh category)

Defined in `scripts/catalog/mapping.ts`. When a brand appears under several tags the highest priority wins.

| OSM tags | Laabh category | Note added |
|---|---|---|
| `shop=supermarket` | groceries | if the brand also has fuel stations: "Its gas stations usually code as gas, not groceries." |
| `shop=greengrocer/butcher/seafood/cheese/health_food/frozen_food/spices/food` | groceries | "Specialty food shops may not count as groceries on cards that only count supermarkets." |
| `shop=bakery`, `shop=deli` | groceries | "can code as groceries or dining depending on the card" |
| `shop=convenience` | **other** (not groceries) | "Convenience stores usually don't count as groceries..." If the brand also sells fuel → **gas** with "Gas pumps code as gas; in-store purchases may code as a convenience store, not groceries." |
| `shop=wholesale` | wholesale-clubs | "Warehouse clubs usually don't count as groceries..." |
| `amenity=fuel` | gas | |
| `amenity=charging_station` | gas | "Counts as gas only on cards that include EV charging." |
| `amenity=restaurant/fast_food/cafe/bar/pub/biergarten/ice_cream/food_court`, `shop=coffee/tea/pastry` | dining | |
| `amenity=pharmacy`, `shop=chemist` | drugstore | "<Store> Pharmacy" of a grocery/big-box/warehouse brand takes the store's category: "A pharmacy inside a store usually codes as that store..." |
| `tourism=hotel/motel/hostel` | hotels | |
| `amenity=car_rental`, `shop=travel_agency`, `tourism=caravan_site` | travel | |
| `amenity=taxi/parking/ferry_terminal` | transit | |
| `amenity=cinema/theatre/arts_centre`, `tourism=theme_park/zoo/aquarium`, `leisure=bowling_alley/amusement_arcade/escape_game/trampoline_park/indoor_play/water_park/miniature_golf` | entertainment | |
| `shop=telecommunication/mobile_phone` (US brands) | utilities | "Paying the monthly bill usually counts as telecom/utilities; buying a phone in the store may code as electronics." |
| `shop=department_store`, `shop=variety_store` | other | department: "...usually code as general retail, not groceries."; dollar stores: "...usually code as general retail, not groceries." |
| `shop=alcohol` | other | "Liquor stores usually code as their own category, not groceries." |
| any other `shop=*`, `leisure=fitness_centre/sports_centre`, `amenity=car_wash/veterinary/post_office`, some `craft=*` | other | |
| `shop=car/motorcycle/truck/boat/cannabis/pawnbroker/money_lender/...`, banks, ATMs, offices, healthcare, schools | skipped | brands that are vehicle makers are dropped everywhere (e.g. a "Tesla" charger is not a gas station) |

Other rules:

- Names: NSI's disambiguation suffixes are removed ("Food City (Arizona)" → "Food City"); duplicates are merged by a normalized key
  (case, accents, punctuation, spaces, `&`/`and`, leading "The" ignored; `+` is kept so "Walmart+" ≠ "Walmart").
- Aliases: NSI `matchNames`, `brand`, `name` (Latin script only, other countries' branch names dropped), max 8.
- Curated vs NSI: same name → curated entry kept as is, NSI may only append aliases. NSI name equal to a curated **alias**: same category →
  its own entry inheriting the curated note and overrides (e.g. "Ralphs" under Kroger); different category → stays only an alias (e.g.
  "Walmart Supercenter" stays under Walmart, other). Grocery sub-formats of a curated general-retail/warehouse store ("Walmart Neighborhood
  Market") take the parent's category and note.
- A few worldwide NSI brands with no US stores are dropped via `WORLD_DENY` in `scripts/catalog/catalog.ts`; some others may remain (NSI
  marks them worldwide) — add them there if they show up.

## How to add or fix a store

- **Change a category, add a caveat note or a per-card override**: add/edit the entry in `scripts/catalog/curated.json` (same shape as
  `Merchant` in `src/lib/schema.ts`; `overrides[].cardId` must exist in `cards.json`). Use the store's common name; if NSI has the same
  name (ignoring case/punctuation) your entry replaces it. Notes should be plain language and only state issuer behavior you are confident of.
- **Add a missing restaurant**: append `{ "name": "...", "aliases": [...] }` to `scripts/catalog/restaurants.json`. This is only for nicer search: any name a person types already works (`src/lib/place.ts`).
- **Add a missing grocer**: append `{ "name": "...", "aliases": [...] }` to `scripts/catalog/regional-grocers.json`.
- **Change how a kind of store maps**: edit `TAG_MAP` in `scripts/catalog/mapping.ts` and update the table above.
- **Fix NSI itself** (wrong name/location): contribute upstream to name-suggestion-index; it flows in on the next weekly run.

Then rebuild (see above), run `npx vitest run scripts/catalog` and `npm run validate:data`, and commit both the input and `merchants.json`.
The build refuses to finish if any curated or regional entry would be lost or changed.
