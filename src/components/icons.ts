// Category + free-money icons (lucide, per-icon imports so they tree-shake).
import {
  BedDouble, CarTaxiFront, Clapperboard, Dumbbell, Fuel, Gift, Luggage, Package, Pill, Plane, Receipt, Shapes, ShieldCheck, ShoppingBag, ShoppingCart,
  Shirt, Star, Store, Ticket, Tv, UtensilsCrossed, Coffee, type LucideIcon,
} from 'lucide-react';

const CATEGORY_ICON: Record<string, LucideIcon> = {
  groceries: ShoppingCart, dining: UtensilsCrossed, gas: Fuel, flights: Plane, hotels: BedDouble, transit: CarTaxiFront, 'online-shopping': Package, drugstore: Pill,
  streaming: Tv, utilities: Receipt, 'wholesale-clubs': Store, other: Shapes, travel: Luggage, entertainment: Ticket,
};
export const categoryIcon = (id: string): LucideIcon => CATEGORY_ICON[id] ?? ShoppingBag;

const BENEFIT: [RegExp, LucideIcon][] = [
  [/uber|lyft|rideshare/i, CarTaxiFront], [/dunkin|coffee/i, Coffee], [/airline|flight|southwest|delta/i, Plane], [/dining|resy|restaurant|tables/i, UtensilsCrossed],
  [/hotel|stays|resort|hilton|\bthe edit\b/i, BedDouble], [/stream|entertainment|apple tv|music|disney|hulu/i, Clapperboard], [/clear|global entry|precheck|tsa/i, ShieldCheck],
  [/walmart/i, ShoppingCart], [/lululemon|saks/i, Shirt], [/equinox|peloton|oura/i, Dumbbell], [/stubhub|ticket/i, Ticket], [/travel/i, Luggage], [/miles|points/i, Star],
];
/** Icon for a free-money item, from its name. */
export function benefitIcon(name: string): LucideIcon {
  for (const [re, icon] of BENEFIT) if (re.test(name)) return icon;
  return Gift;
}
