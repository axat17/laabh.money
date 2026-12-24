// What buying and owning a home costs in each state. Every figure is an editable starting estimate, checked 2026-12-24.
//
// tax   yearly property tax, % of home value. Census-based averages (Tax Foundation 2026 edition, as republished).
//       In states that raise the tax when a home is sold (`resets`), the higher published figure is used, because averages include long-time owners.
// ins   yearly home insurance for about $300,000 of cover (Insurance.com 2026, or Insurify / an open dataset where `insEst`).
// buy   transfer tax the BUYER usually pays, % of price. Who pays is custom and can be agreed in the contract.
// loan  tax on the mortgage itself, % of the loan.
// title, settle, record, law: open dataset "U.S. 50-State + DC Home Closing Costs" by WooodHead (MIT licence, 2026), a guide only.
// lawyer: a lawyer is required or usual at closing.
export interface Place { id: string; label: string; buy?: number; loan?: number; note: string }
export interface StateCost {
  code: string; name: string; price: number; tax: number; ins: number; insEst?: boolean; buy: number; loan: number;
  title: number; settle: number; record: number; law: number; lawyer: boolean; resets?: boolean; places?: Place[]; watch: string[];
}
const FLOOD = 'Normal home insurance does not cover floods. Look up the address on FEMA’s flood map before you offer.';
const WIND = 'Near the coast, wind or hurricane cover can be a separate policy with its own large deductible.';
const HAIL = 'Hail and wind claims often have their own deductible, commonly 1% to 5% of the home’s insured value.';
const FIRE = 'In wildfire areas insurance can be hard to get or cost far more. Get a real quote before you offer.';
const QUAKE = 'Earthquakes are not covered by normal home insurance. Cover is sold separately.';
const RADON = 'Radon gas is common here. A test is cheap, and a fix often costs $1,000 to $2,500.';
const WELL = 'Many homes use a well and septic tank. Test both: replacing a septic system can cost over $10,000.';
const OIL = 'Many homes heat with oil or propane. Ask for a year of fuel bills and check for buried oil tanks.';
const RESET = 'The property tax can jump after you buy, because the sale resets the taxed value. Work out the tax on your price, not the seller’s bill.';
const CLAY = 'Clay soil moves and cracks foundations. Consider a foundation check.';
const MINE = 'Old coal mines run under many homes. Ask about mine subsidence cover, which is sold separately.';
const SPECIAL = 'Newer areas often add special district taxes on top of the normal property tax. Ask for the full tax bill.';

type Row = [code: string, name: string, price: number, tax: number, ins: number, insEst: 0 | 1, buy: number, loan: number, title: number, settle: number, record: number, law: number, lawyer: 0 | 1, watch: string[], more?: { resets?: boolean; places?: Place[] }];
const ROWS: Row[] = [
  ['AL', 'Alabama', 230000, 0.38, 3716, 0, 0.1, 0.15, 0.52, 850, 95, 950, 1, [WIND, 'You must claim the homestead tax break yourself after you move in, or you can pay about double.']],
  ['AK', 'Alaska', 360000, 1.04, 1492, 0, 0, 0, 0.58, 1050, 90, 1100, 0, [QUAKE, 'Heating is a major cost. Ask for a full winter of bills.']],
  ['AZ', 'Arizona', 425000, 0.48, 2397, 0, 0, 0, 0.54, 1150, 60, 1000, 0, ['Homes that were rented out are taxed more. Tell the county it is now your own home.', 'Air conditioning runs most of the year. Check the age of the unit: a new one can cost $8,000 or more.']],
  ['AR', 'Arkansas', 205000, 0.54, 3195, 0, 0.165, 0, 0.5, 800, 75, 900, 0, [HAIL, 'Claim the homestead tax break yourself after you buy.']],
  ['CA', 'California', 785000, 1.18, 1653, 0, 0.055, 0, 0.52, 1650, 145, 1600, 0, ['Your property tax starts at about 1.1% to 1.25% of what you paid, whatever the seller paid before.', 'Expect one or two extra “supplemental” tax bills in the first year. Your lender usually does not pay them for you.', FIRE, QUAKE, 'Mello-Roos district taxes can add thousands a year in newer areas.'], { resets: true }],
  ['CO', 'Colorado', 545000, 0.49, 5511, 0, 0.01, 0, 0.5, 1100, 65, 1100, 0, [HAIL, FIRE, SPECIAL, RADON, 'Some mountain towns add their own transfer tax, often 1% to 2%, usually paid by the buyer.']],
  ['CT', 'Connecticut', 405000, 1.54, 2132, 0, 0, 0, 0.48, 950, 195, 1650, 1, [OIL, 'In the northeast of the state, some foundations are crumbling because of bad concrete. Ask for a core test.', WELL]],
  ['DE', 'Delaware', 378000, 0.5, 1461, 0, 2, 0, 0.52, 950, 140, 1500, 1, ['The transfer tax is one of the highest in the country: about 4%, usually split with the seller.', 'All three counties recently updated home values, so check the new tax bill.', FLOOD]],
  ['DC', 'District of Columbia', 620000, 0.56, 1200, 1, 1.45, 0, 0.55, 1250, 165, 1450, 1, ['Buyers pay a recording tax of 1.1% under $400,000 and 1.45% from there up. First-time buyers can get a lower rate.', 'Condo and co-op fees are common and can be high.']],
  ['FL', 'Florida', 392000, 0.91, 8471, 0, 0, 0.55, 0.55, 1150, 110, 1300, 0, ['Home insurance is the biggest surprise here. Get a real quote before you offer.', 'Older homes need a wind and “4-point” inspection before anyone will insure them, about $75 to $200 each.', WIND, FLOOD, RESET, 'Condos may have large one-time charges for building repairs. Ask for the reserve study.', 'Newer areas often have CDD fees of $1,000 to $3,000 a year on the tax bill.'], { resets: true }],
  ['GA', 'Georgia', 332000, 0.77, 2301, 0, 0, 0.3, 0.5, 950, 90, 1250, 1, ['Claim your homestead tax break by April 1.', 'Get a termite inspection.', 'Buyers pay a tax on the mortgage, up to $25,000.']],
  ['HI', 'Hawaii', 845000, 0.27, 738, 0, 0, 0, 0.55, 1550, 125, 1500, 0, ['The low insurance price leaves out hurricane cover, which lenders require. It can cost as much again or more.', 'Some homes stand on leased land. You pay ground rent, and the lease can end.', 'Electricity costs far more than on the mainland.', 'Lava areas on the Big Island can be very hard to insure.']],
  ['ID', 'Idaho', 448000, 0.63, 2412, 0, 0, 0, 0.54, 1050, 70, 950, 0, [FIRE, 'Apply for the homeowner’s tax break yourself.', RADON]],
  ['IL', 'Illinois', 282000, 1.88, 2802, 0, 0, 0, 0.54, 1100, 135, 1050, 1, ['Property tax is among the highest in the country, and bills are paid a year behind. Make sure the seller pays their share at closing.', RADON, MINE], { places: [{ id: 'chicago', label: 'Chicago', buy: 0.75, note: 'Chicago buyers pay a transfer tax of $7.50 for each $1,000.' }] }],
  ['IN', 'Indiana', 242000, 0.76, 2869, 0, 0, 0, 0.5, 850, 80, 900, 0, [RADON, 'Property tax bills come a year behind. Check who pays for the time before you owned it.', 'File for the homestead tax break.']],
  ['IA', 'Iowa', 220000, 1.33, 3148, 0, 0, 0, 0.38, 800, 85, 950, 1, [RADON, 'Tax bills come well over a year behind. Agree with the seller who pays what.', HAIL]],
  ['KS', 'Kansas', 232000, 1.21, 5289, 0, 0, 0, 0.5, 850, 80, 900, 0, [HAIL, 'New areas can have “special assessments” for roads and sewers on the tax bill.', CLAY]],
  ['KY', 'Kentucky', 216000, 0.72, 4471, 0, 0, 0, 0.5, 850, 95, 950, 1, [MINE, 'Some cities and counties also tax your home insurance bill.', FLOOD]],
  ['LA', 'Louisiana', 212000, 0.55, 5185, 0, 0, 0, 0.54, 950, 140, 1050, 1, [FLOOD, WIND, 'Get insurance quotes before you offer: some areas have few companies left.', 'Get a termite inspection.']],
  ['ME', 'Maine', 382000, 0.98, 1335, 0, 0.22, 0, 0.48, 950, 95, 1150, 1, [OIL, WELL, 'Well water can hold arsenic. Pay for the full test.']],
  ['MD', 'Maryland', 418000, 0.92, 1740, 1, 1.25, 0, 0.54, 1050, 130, 1150, 1, ['State and county taxes on the sale add up to about 1% to 2.5% in total. They are usually split, but the contract decides.', 'Some homes in and near Baltimore have “ground rent”: you own the house but rent the land.', 'New homes may carry a yearly water and sewer hook-up charge for decades.', FLOOD]],
  ['MA', 'Massachusetts', 615000, 1.0, 2112, 0, 0, 0, 0.48, 1050, 425, 1750, 1, ['Septic systems must pass a “Title 5” test when a home is sold.', OIL, 'Offers often leave out the inspection. A new state rule protects your right to one, so ask.', 'Homes built before 1978 may need lead paint removed if a child under 6 lives there.']],
  ['MI', 'Michigan', 238000, 1.44, 1720, 1, 0, 0, 0.52, 950, 90, 1000, 0, [RESET, 'File the “principal residence” form or you pay extra school tax.', 'Basements flood. Ask about the sump pump and sewer backup cover.'], { resets: true }],
  ['MN', 'Minnesota', 336000, 1.0, 3333, 0, 0, 0.23, 0.5, 950, 115, 1050, 0, [HAIL, RADON, 'Ice dams damage roofs. Look at the attic insulation.', 'File for the homestead tax break.']],
  ['MS', 'Mississippi', 185000, 0.54, 2680, 1, 0, 0, 0.5, 850, 75, 950, 1, [WIND, FLOOD, 'File for homestead by April 1, or your tax can be much higher.']],
  ['MO', 'Missouri', 245000, 0.96, 2350, 1, 0, 0, 0.5, 850, 75, 900, 0, [HAIL, 'Sinkholes and quakes near the south-east need extra cover.', CLAY]],
  ['MT', 'Montana', 458000, 0.79, 2180, 1, 0, 0, 0.54, 1050, 70, 1000, 0, [FIRE, WELL, 'Water rights are separate from the land. Check they come with the home.', 'Second homes are now taxed more than main homes.']],
  ['NE', 'Nebraska', 264000, 1.44, 3744, 1, 0, 0, 0.5, 850, 80, 900, 0, [HAIL, RADON, 'Some newer areas pay an extra district (SID) tax.']],
  ['NV', 'Nevada', 438000, 0.49, 1320, 1, 0, 0, 0.52, 1100, 95, 1050, 0, ['File the owner-occupied form to get the 3% yearly cap on your tax bill instead of 8%.', SPECIAL, 'Many areas have more than one HOA fee.']],
  ['NH', 'New Hampshire', 472000, 1.5, 1300, 0, 0.75, 0, 0.48, 950, 115, 1200, 1, ['Buyers pay 0.75% transfer tax, and so does the seller.', OIL, WELL, RADON]],
  ['NJ', 'New Jersey', 525000, 1.88, 1620, 1, 0, 0, 0.54, 1100, 210, 1850, 1, ['Property tax is the highest in the country. Some towns are well over 3%.', 'Since July 2025 the extra tax on homes over $1 million is paid by the seller, not you.', 'Buried oil tanks can cost tens of thousands to clean up. Pay for a tank sweep.', FLOOD]],
  ['NM', 'New Mexico', 308000, 0.8, 1920, 1, 0, 0, 0.58, 950, 65, 950, 0, ['The yearly cap on tax increases ends when a home is sold. Locals call the jump “tax lightning”.', FIRE, WELL], { resets: true }],
  ['NY', 'New York', 465000, 1.3, 1960, 1, 0, 1.0, 0.58, 1250, 320, 2000, 1, ['Buyers pay a tax on the mortgage. It is about 0.75% to 1.05% in most counties and far more in New York City.', 'From $1 million up, buyers also pay a “mansion tax” of 1% or more on the whole price.', 'Property tax in many suburbs and upstate towns is over 2%.', OIL], { places: [{ id: 'nyc', label: 'New York City', loan: 1.8, note: 'New York City’s mortgage tax is 1.8% of the loan, or 1.925% from $500,000 up. Co-ops do not pay it, but have their own fees.' }] }],
  ['NC', 'North Carolina', 334000, 0.62, 3192, 1, 0, 0, 0.46, 900, 95, 1350, 1, ['You pay the seller a “due diligence” fee up front. You usually lose it if you back out.', WIND, FLOOD]],
  ['ND', 'North Dakota', 262000, 0.98, 2290, 1, 0, 0, 0.48, 850, 65, 900, 0, ['Newer areas often carry “specials”: years of extra tax for streets and sewers. Ask for the balance.', HAIL, RADON]],
  ['OH', 'Ohio', 224000, 1.36, 1510, 1, 0, 0, 0.55, 900, 95, 950, 0, [RADON, 'Tax bills come months behind. Check the seller pays their share.', MINE, 'Some cities require a point-of-sale inspection and repairs.']],
  ['OK', 'Oklahoma', 208000, 0.88, 5378, 0, 0, 0.1, 0.5, 850, 80, 900, 0, ['Home insurance is among the highest in the country.', HAIL, CLAY, 'Many homes have no storm shelter. Adding one costs roughly $3,000 to $8,000.']],
  ['OR', 'Oregon', 496000, 0.81, 1356, 1, 0, 0, 0.52, 1150, 125, 1100, 0, [QUAKE, FIRE, 'Old buried oil tanks are common in Portland. Pay for a tank search.', 'Portland charges sellers for an energy report. Ask to see it.'], { places: [{ id: 'washco', label: 'Washington County', buy: 0.05, note: 'Washington County has a 0.1% transfer tax, usually split.' }] }],
  ['PA', 'Pennsylvania', 268000, 1.26, 1520, 1, 1, 0, 0.64, 950, 185, 1200, 0, ['The transfer tax is about 2% in most places, usually split with the seller.', MINE, RADON, 'Many towns also have an earned income tax.'], { places: [{ id: 'phl', label: 'Philadelphia', buy: 2.289, note: 'Philadelphia’s transfer tax is 4.578% in total. This is half.' }, { id: 'pit', label: 'Pittsburgh', buy: 2.5, note: 'Pittsburgh’s transfer tax is about 5% in total. This is half.' }] }],
  ['RI', 'Rhode Island', 458000, 1.12, 1980, 1, 0, 0, 0.48, 950, 125, 1300, 1, [FLOOD, OIL, 'Old cesspools must be replaced after a sale.', WIND]],
  ['SC', 'South Carolina', 304000, 0.56, 2340, 1, 0, 0, 0.48, 900, 85, 1250, 1, ['You must apply for the 4% “legal residence” rate. Without it your tax can be two to three times higher.', RESET, WIND, FLOOD], { resets: true }],
  ['SD', 'South Dakota', 302000, 1.0, 2480, 1, 0, 0, 0.5, 850, 65, 900, 0, [HAIL, RADON, 'File for owner-occupied tax status.']],
  ['TN', 'Tennessee', 318000, 0.46, 3198, 0, 0.37, 0.115, 0.52, 950, 95, 1000, 0, ['Buyers usually pay the 0.37% transfer tax and a small tax on the mortgage.', 'Sinkhole cover is separate. Ask your insurer.', 'Get a termite inspection.']],
  ['TX', 'Texas', 315000, 1.78, 4582, 0, 0, 0, 0.65, 1100, 115, 1100, 0, ['Property tax is high because there is no state income tax. Newer areas with MUD or PID districts can pass 2.5% to 3%.', RESET, HAIL, CLAY, 'You pay the seller an “option fee” to keep the right to back out.', 'New-build tax bills jump in year two, once the house, not just the land, is taxed.'], { resets: true }],
  ['UT', 'Utah', 522000, 0.48, 1380, 1, 0, 0, 0.52, 1050, 65, 1000, 0, [QUAKE, RADON, 'New homes start at the full tax rate until you show it is your main home.']],
  ['VT', 'Vermont', 386000, 1.51, 1063, 0, 1.47, 0, 0.48, 950, 125, 1250, 1, ['Buyers pay the transfer tax: 0.5% on the first $200,000 of a main home, then 1.47%. Second homes pay 3.62%.', 'File the Homestead Declaration every spring, or pay a higher rate.', OIL, WELL, FLOOD]],
  ['VA', 'Virginia', 392000, 0.75, 1690, 1, 0.333, 0.333, 0.52, 1050, 110, 1150, 0, ['Buyers pay a tax on both the deed and the mortgage, about a third of one percent each.', 'You also pay a yearly tax on your cars.', 'In northern Virginia and Hampton Roads the seller pays extra regional taxes and may ask you to share.']],
  ['WA', 'Washington', 592000, 0.92, 1753, 0, 0, 0, 0.52, 1350, 310, 1250, 0, ['The seller pays the state’s big sales tax on homes, 1.1% to 3%.', QUAKE, FIRE, 'A side sewer can be your job to fix, all the way to the street.']],
  ['WV', 'West Virginia', 168000, 0.48, 1610, 1, 0, 0, 0.5, 850, 85, 1000, 1, [MINE, FLOOD, 'Mineral rights are often owned by someone else. Ask the lawyer.', RADON]],
  ['WI', 'Wisconsin', 298000, 1.32, 1540, 1, 0, 0, 0.5, 900, 85, 950, 0, [RADON, 'Tax bills are due in December or January, so agree with the seller who pays.', 'Basements can leak. Ask about drain tile.']],
  ['WY', 'Wyoming', 342000, 0.58, 2060, 1, 0, 0, 0.52, 900, 60, 950, 0, [HAIL, WELL, 'Mineral rights are often not included.']],
];
export const HOME_STATES: StateCost[] = ROWS.map(([code, name, price, tax, ins, insEst, buy, loan, title, settle, record, law, lawyer, watch, more]) => ({ code, name, price, tax, ins, insEst: !!insEst, buy, loan, title, settle, record, law, lawyer: !!lawyer, watch, ...more }));
export const HOME_CHECKED = '2026-12-24';
export const HOME_RATE = 7.15;
export const HOME_LIMIT = 855400;
export const HOME_SOURCES: [string, string, string][] = [
  ['Mortgage rate, week of December 17, 2026', 'Freddie Mac', 'https://www.freddiemac.com/pmms'],
  ['Property tax by state', 'Tax Foundation', 'https://taxfoundation.org/data/all/state/property-taxes-by-state-county/'],
  ['Home insurance by state', 'Insurance.com', 'https://www.insurance.com/home-and-renters-insurance/home-insurance-basics/average-homeowners-insurance-rates-by-state'],
  ['Largest normal loan, 2027', 'NAHB, on the FHFA announcement', 'https://www.nahb.org/blog/2026/11/conforming-loan-limits'],
  ['VA loan fee', 'Veterans Affairs', 'https://www.va.gov/housing-assistance/home-loans/funding-fee-and-closing-costs/'],
  ['What is on your closing papers', 'Consumer Financial Protection Bureau', 'https://www.consumerfinance.gov/owning-a-home/closing-disclosure/'],
  ['New Jersey seller-paid tax', 'Troutman Pepper Locke', 'https://www.troutman.com/insights/new-jersey-increases-mansion-tax-rates-and-shifts-payment-obligation-to-sellers.html'],
  ['Philadelphia transfer tax', 'City of Philadelphia', 'https://www.phila.gov/2025-07-28-phillys-realty-transfer-tax-rate-is-now-4-578/'],
  ['Vermont transfer tax', 'Vermont Department of Taxes', 'https://tax.vermont.gov/property/property-transfer-tax'],
  ['Flood maps', 'FEMA', 'https://msc.fema.gov/portal/search'],
];
