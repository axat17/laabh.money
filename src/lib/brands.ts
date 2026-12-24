// Bonuses that only count at one brand ("Delta purchases", "Hilton hotels"). An earn entry with `brand` set never counts
// for a whole kind of shopping: it only applies when the store being looked up belongs to that brand.
// `where` finishes the sentence "Or $7 back per $100 …". `re` is tested against the store name, lower-cased and trimmed.
export const BRANDS = {
  delta: { label: 'Delta', where: 'when you buy from Delta', re: /^delta( air ?lines?)?$/ },
  jetblue: { label: 'JetBlue', where: 'when you buy from JetBlue', re: /^jetblue/ },
  united: { label: 'United', where: 'when you buy from United', re: /^united( airlines)?$/ },
  southwest: { label: 'Southwest', where: 'when you buy from Southwest', re: /^southwest( airlines)?$/ },
  american: { label: 'American Airlines', where: 'when you buy from American Airlines', re: /^american airlines/ },
  alaska: { label: 'Alaska & Hawaiian Airlines', where: 'when you buy from Alaska or Hawaiian Airlines', re: /^(alaska|hawaiian) air/ },
  'air-canada': { label: 'Air Canada', where: 'when you buy from Air Canada', re: /^air canada/ },
  avios: { label: 'British Airways, Aer Lingus & Iberia', where: 'when you buy from British Airways, Aer Lingus, Iberia or LEVEL', re: /^(british airways|aer lingus|iberia|level airlines|level$)/ },
  hilton: { label: 'Hilton hotels', where: 'at Hilton hotels', re: /\bhilton\b|^(hampton( inn.*)?$|double ?tree|embassy suites|conrad( hotels.*)?$|waldorf astoria|homewood suites|home2 suites|tru by|canopy by|curio collection|tapestry collection|motto by|lxr hotels|spark by)/ },
  marriott: { label: 'Marriott hotels', where: 'at Marriott hotels', re: /\bmarriott\b|^(the )?(sheraton|westin|ritz[- ]carlton|st\.? regis|w hotels?|courtyard( by.*)?$|residence inn|fairfield (inn|by)|springhill suites|towneplace suites|aloft|moxy|ac hotels?|autograph collection|tribute portfolio|le m[eé]ridien|renaissance hotels?|delta hotels|four points|element (by|hotels)|gaylord hotels|jw |edition hotels|luxury collection)/ },
  hyatt: { label: 'Hyatt hotels', where: 'at Hyatt hotels', re: /\bhyatt\b|^(andaz|alila|miraval|thompson hotels?|caption by)/ },
  ihg: { label: 'IHG hotels', where: 'at IHG hotels', re: /^(ihg|holiday inn|crowne plaza|intercontinental|kimpton|hotel indigo|staybridge suites|candlewood suites|even hotels?|avid hotels?|voco|six senses)/ },
  wyndham: { label: 'Wyndham hotels', where: 'at Wyndham hotels', re: /\bwyndham\b|^(ramada|days inn|super 8|la quinta|microtel|baymont|howard johnson|travelodge|hawthorn suites|wingate|americinn)/ },
  choice: { label: 'Choice hotels', where: 'at Choice hotels', re: /^(choice hotels|comfort (inn|suites)|quality inn|econo ?lodge|sleep inn|clarion|cambria hotels?|mainstay suites|suburban (extended|studios)|rodeway inn|ascend (hotel|collection)|woodspring suites|radisson|country inn)/ },
  'aadvantage-hotels': { label: 'AAdvantage Hotels', where: 'when you book on the AAdvantage Hotels website', re: /^aadvantage hotels/ },
  'united-hotels': { label: 'Renowned Hotels', where: 'when you prepay a United “Renowned Hotels” stay', re: /^renowned hotels/ },
  amazon: { label: 'Amazon', where: 'at Amazon', re: /^(amazon|amazon\.com|amazon fresh|amazon business)$/ },
  'whole-foods': { label: 'Whole Foods', where: 'at Whole Foods', re: /^whole foods/ },
  'costco-gas': { label: 'Costco gas', where: 'on gas at Costco', re: /^costco (gas|gasoline|fuel)/ },
  costco: { label: 'Costco', where: 'at Costco', re: /^costco/ },
  'sams-club': { label: 'Sam’s Club', where: 'at Sam’s Club', re: /^sam['’]?s club/ },
  walmart: { label: 'Walmart', where: 'at Walmart', re: /^walmart/ },
  'best-buy': { label: 'Best Buy', where: 'at Best Buy', re: /^best buy/ },
  instacart: { label: 'Instacart', where: 'at Instacart', re: /^instacart/ },
  doordash: { label: 'DoorDash', where: 'at DoorDash', re: /^(doordash|caviar$)/ },
  'apple-partners': { label: 'Apple & partner stores', where: 'at Apple, Nike, Uber, Walgreens and Exxon when you use Apple Pay', re: /^(apple$|apple store|apple tv\+|apple music|nike|uber$|uber eats|walgreens|exxon|mobil$)/ },
  'car-rentals': { label: 'Rental cars', where: 'on rental cars', re: /^(hertz|avis|enterprise( rent.*)?|national car rental|alamo( rent.*)?|budget (car|rent).*|dollar (car|rent).*|thrifty (car|rent).*|sixt)( car rental)?$/ },
  'online-groceries': { label: 'Groceries ordered online', where: 'when you order groceries online', re: /^(instacart|fresh ?direct|amazon fresh|shipt|misfits market|thrive market|imperfect foods|weee)/ },
} as const satisfies Record<string, { label: string; where: string; re: RegExp }>;
export type BrandId = keyof typeof BRANDS;
export const BRAND_IDS = Object.keys(BRANDS) as [BrandId, ...BrandId[]];

/** Does a store belong to this brand? ("Hampton Inn & Suites" → Hilton; "Delta Sonic Car Wash" is not Delta.) */
export function storeIsBrand(store: string | undefined, brand: BrandId): boolean {
  return !!store && BRANDS[brand].re.test(store.trim().toLowerCase());
}

/** 3-month bonuses can name kinds of store we file under "other". Which stores those words mean: */
const OTHER_KINDS: [RegExp, RegExp][] = [
  [/home improvement/i, /^(the )?home depot|^lowe['’]?s$|^menards|^ace hardware|^true value/],
  [/department store/i, /^(macy|nordstrom|kohl['’]?s|jc ?penney|dillard|bloomingdale|saks|neiman marcus|belk$)/],
];
/** Does a 3-month bonus tagged "other" cover this store? Without a store the answer is no: it is never "everything else". */
export const otherBonusCovers = (label: string | undefined, store: string | undefined): boolean =>
  !!label && !!store && OTHER_KINDS.some(([l, s]) => l.test(label) && s.test(store.trim().toLowerCase()));
