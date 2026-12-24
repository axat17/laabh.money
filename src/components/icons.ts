// Category + free-money icons (Material icons, one path import each so they tree-shake).
import { BagIcon, BedtimeIcon, CarIcon, CartIcon, CoffeeIcon, DiningIcon, FitnessIcon, GasIcon, GiftIcon, LuggageIcon, MovieIcon, PackageIcon, PillIcon, PlaneIcon, ReceiptIcon, ShapesIcon, ShieldIcon, ShirtIcon, StarIcon, StoreIcon, TicketIcon, TvIcon, type Icon } from '../ui/icons';

const CATEGORY_ICON: Record<string, Icon> = {
  groceries: CartIcon, dining: DiningIcon, gas: GasIcon, flights: PlaneIcon, hotels: BedtimeIcon, transit: CarIcon, 'online-shopping': PackageIcon, drugstore: PillIcon,
  streaming: TvIcon, utilities: ReceiptIcon, 'wholesale-clubs': StoreIcon, other: ShapesIcon, travel: LuggageIcon, entertainment: TicketIcon,
};
export const categoryIcon = (id: string): Icon => CATEGORY_ICON[id] ?? BagIcon;

const BENEFIT: [RegExp, Icon][] = [
  [/uber|lyft|rideshare/i, CarIcon], [/dunkin|coffee/i, CoffeeIcon], [/airline|flight|southwest|delta/i, PlaneIcon], [/dining|resy|restaurant|tables/i, DiningIcon],
  [/hotel|stays|resort|hilton|\bthe edit\b/i, BedtimeIcon], [/stream|entertainment|apple tv|music|disney|hulu/i, MovieIcon], [/clear|global entry|precheck|tsa/i, ShieldIcon],
  [/walmart/i, CartIcon], [/lululemon|saks/i, ShirtIcon], [/equinox|peloton|oura/i, FitnessIcon], [/stubhub|ticket/i, TicketIcon], [/travel/i, LuggageIcon], [/miles|points/i, StarIcon],
];
/** Icon for a free-money item, from its name. */
export function benefitIcon(name: string): Icon {
  for (const [re, icon] of BENEFIT) if (re.test(name)) return icon;
  return GiftIcon;
}
