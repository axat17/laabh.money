// Category + free-money icons (Material icons, one path import each so they tree-shake).
import type { SvgIconComponent } from '@mui/icons-material';
import BedtimeIcon from '@mui/icons-material/Hotel';
import CarIcon from '@mui/icons-material/LocalTaxi';
import MovieIcon from '@mui/icons-material/Movie';
import FitnessIcon from '@mui/icons-material/FitnessCenter';
import GasIcon from '@mui/icons-material/LocalGasStation';
import GiftIcon from '@mui/icons-material/CardGiftcard';
import LuggageIcon from '@mui/icons-material/Luggage';
import PackageIcon from '@mui/icons-material/Inventory2';
import PillIcon from '@mui/icons-material/LocalPharmacy';
import PlaneIcon from '@mui/icons-material/Flight';
import ReceiptIcon from '@mui/icons-material/ReceiptLong';
import ShapesIcon from '@mui/icons-material/Category';
import ShieldIcon from '@mui/icons-material/VerifiedUser';
import BagIcon from '@mui/icons-material/ShoppingBag';
import CartIcon from '@mui/icons-material/ShoppingCart';
import ShirtIcon from '@mui/icons-material/Checkroom';
import StarIcon from '@mui/icons-material/Star';
import StoreIcon from '@mui/icons-material/Storefront';
import TicketIcon from '@mui/icons-material/ConfirmationNumber';
import TvIcon from '@mui/icons-material/Tv';
import DiningIcon from '@mui/icons-material/Restaurant';
import CoffeeIcon from '@mui/icons-material/Coffee';

const CATEGORY_ICON: Record<string, SvgIconComponent> = {
  groceries: CartIcon, dining: DiningIcon, gas: GasIcon, flights: PlaneIcon, hotels: BedtimeIcon, transit: CarIcon, 'online-shopping': PackageIcon, drugstore: PillIcon,
  streaming: TvIcon, utilities: ReceiptIcon, 'wholesale-clubs': StoreIcon, other: ShapesIcon, travel: LuggageIcon, entertainment: TicketIcon,
};
export const categoryIcon = (id: string): SvgIconComponent => CATEGORY_ICON[id] ?? BagIcon;

const BENEFIT: [RegExp, SvgIconComponent][] = [
  [/uber|lyft|rideshare/i, CarIcon], [/dunkin|coffee/i, CoffeeIcon], [/airline|flight|southwest|delta/i, PlaneIcon], [/dining|resy|restaurant|tables/i, DiningIcon],
  [/hotel|stays|resort|hilton|\bthe edit\b/i, BedtimeIcon], [/stream|entertainment|apple tv|music|disney|hulu/i, MovieIcon], [/clear|global entry|precheck|tsa/i, ShieldIcon],
  [/walmart/i, CartIcon], [/lululemon|saks/i, ShirtIcon], [/equinox|peloton|oura/i, FitnessIcon], [/stubhub|ticket/i, TicketIcon], [/travel/i, LuggageIcon], [/miles|points/i, StarIcon],
];
/** Icon for a free-money item, from its name. */
export function benefitIcon(name: string): SvgIconComponent {
  for (const [re, icon] of BENEFIT) if (re.test(name)) return icon;
  return GiftIcon;
}
