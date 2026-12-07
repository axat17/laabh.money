// Category + free-money icons (lucide, per-icon imports — tree-shaken). Use with <IconTile>.
import {
  BedDouble, CarTaxiFront, Clapperboard, Dumbbell, Fuel, Gift, Luggage, Package, Pill, Plane, Receipt, Shapes, ShieldCheck, ShoppingBag, ShoppingCart,
  Shirt, Star, Store, Ticket, Tv, UtensilsCrossed, Coffee, type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from './cx';

export type Tint = 'indigo' | 'green' | 'amber' | 'sky' | 'rose' | 'violet' | 'teal' | 'slate';
export const CATEGORY_ICON: Record<string, { icon: LucideIcon; tint: Tint }> = {
  groceries: { icon: ShoppingCart, tint: 'green' },
  dining: { icon: UtensilsCrossed, tint: 'amber' },
  gas: { icon: Fuel, tint: 'rose' },
  flights: { icon: Plane, tint: 'sky' },
  hotels: { icon: BedDouble, tint: 'violet' },
  transit: { icon: CarTaxiFront, tint: 'amber' },
  'online-shopping': { icon: Package, tint: 'indigo' },
  drugstore: { icon: Pill, tint: 'rose' },
  streaming: { icon: Tv, tint: 'violet' },
  utilities: { icon: Receipt, tint: 'teal' },
  'wholesale-clubs': { icon: Store, tint: 'sky' },
  other: { icon: Shapes, tint: 'slate' },
  travel: { icon: Luggage, tint: 'sky' },
  entertainment: { icon: Ticket, tint: 'violet' },
};
export const categoryIcon = (id: string) => CATEGORY_ICON[id] ?? { icon: ShoppingBag, tint: 'slate' as Tint };

const BENEFIT: [RegExp, LucideIcon, Tint][] = [
  [/uber|lyft|rideshare/i, CarTaxiFront, 'amber'], [/dunkin|coffee/i, Coffee, 'amber'], [/airline|flight|southwest|delta/i, Plane, 'sky'],
  [/dining|resy|restaurant|tables/i, UtensilsCrossed, 'amber'], [/hotel|stays|resort|hilton|\bthe edit\b/i, BedDouble, 'violet'],
  [/stream|entertainment|apple tv|music|disney|hulu/i, Clapperboard, 'violet'], [/clear|global entry|precheck|tsa/i, ShieldCheck, 'teal'],
  [/walmart/i, ShoppingCart, 'green'], [/lululemon|saks/i, Shirt, 'rose'], [/equinox|peloton|oura/i, Dumbbell, 'rose'],
  [/stubhub|ticket/i, Ticket, 'violet'], [/travel/i, Luggage, 'sky'], [/miles|points/i, Star, 'indigo'],
];
/** Icon for a free-money item, from its name. */
export function benefitIcon(name: string): { icon: LucideIcon; tint: Tint } {
  for (const [re, icon, tint] of BENEFIT) if (re.test(name)) return { icon, tint };
  return { icon: Gift, tint: 'indigo' };
}

/** Tinted rounded square holding an icon. size 32 | 40 | 48 | 56. <IconTile icon={ShoppingCart} tint="green" /> */
export function IconTile({ icon: Icon, tint = 'indigo', size = 40, className, children }: { icon?: LucideIcon; tint?: Tint; size?: 32 | 40 | 48 | 56; className?: string; children?: ReactNode }) {
  return (
    <span className={cx('ui-icontile', `tint-${tint}`, className)} style={{ width: size, height: size }} aria-hidden="true">
      {Icon ? <Icon size={Math.round(size * 0.5)} strokeWidth={1.9} /> : children}
    </span>
  );
}
