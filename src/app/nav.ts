// Navigation + route titles for the app shell (sidebar, rail, tab bar, top bar, command palette, document titles).
import type { SvgIconComponent } from '@mui/icons-material';
import VerifiedIcon from '@mui/icons-material/Verified';
import BellIcon from '@mui/icons-material/NotificationsActive';
import CalcIcon from '@mui/icons-material/Calculate';
import CalendarIcon from '@mui/icons-material/CalendarMonth';
import ReportIcon from '@mui/icons-material/Description';
import BulbIcon from '@mui/icons-material/LightbulbOutlined';
import RepeatIcon from '@mui/icons-material/Repeat';
import AddCircleIcon from '@mui/icons-material/AddCircleOutlineOutlined';
import CoinsIcon from '@mui/icons-material/Paid';
import GiftIcon from '@mui/icons-material/CardGiftcard';
import HomeIcon from '@mui/icons-material/Home';
import HouseIcon from '@mui/icons-material/HolidayVillageOutlined';
import InfoIcon from '@mui/icons-material/InfoOutlined';
import AppsIcon from '@mui/icons-material/Apps';
import MapIcon from '@mui/icons-material/Map';
import CelebrationIcon from '@mui/icons-material/Celebration';
import PlaneIcon from '@mui/icons-material/Flight';
import RefreshIcon from '@mui/icons-material/Autorenew';
import SaveIcon from '@mui/icons-material/SaveOutlined';
import ScaleIcon from '@mui/icons-material/Balance';
import SparklesIcon from '@mui/icons-material/AutoAwesome';
import AccountIcon from '@mui/icons-material/AccountCircleOutlined';
import SavingsIcon from '@mui/icons-material/SavingsOutlined';
import FlagIcon from '@mui/icons-material/FlagOutlined';
import TrendingIcon from '@mui/icons-material/TrendingUpOutlined';
import EventIcon from '@mui/icons-material/EventOutlined';
import PinIcon from '@mui/icons-material/PlaceOutlined';
import TrophyIcon from '@mui/icons-material/EmojiEventsOutlined';
import { TOOLS } from '../features/tools/registry';
import { authEnabled } from '../lib/auth/config';

export interface NavItem { to: string; label: string; short?: string; icon: SvgIconComponent; desc?: string; match?: (p: string) => boolean }
/** Home, Which card?, Free money + a quiet "More" (docs/UX-SPEC.md): the phone's bottom tab bar. */
export const TABS: NavItem[] = [
  { to: '/', label: 'Home', icon: HomeIcon, match: p => p === '/' || p === '/add' || p.startsWith('/card/') },
  { to: '/which-card', label: 'Which card?', icon: SparklesIcon, match: p => p.startsWith('/which-card') },
  { to: '/free-money', label: 'Free money', icon: GiftIcon, match: p => p.startsWith('/free-money') },
  { to: '/more', label: 'More', icon: AppsIcon, match: () => true },
];
export const activeTab = (path: string) => TABS.find(t => t.match!(path))!.to;

/** Everything under "More" (also the sidebar's second group on desktop). */
export const MORE_NAV: NavItem[] = [
  { to: '/progress', label: 'My progress', short: 'My progress', icon: TrophyIcon, desc: 'The free money you’ve used, milestones and your weekly check-in.' },
  { to: '/worth-it', label: 'Is my card worth it?', short: 'Worth it?', icon: VerifiedIcon, desc: 'See if a card gives you back more than its yearly fee.' },
  { to: '/more-to-get', label: 'More you can get', short: 'More to get', icon: BulbIcon, desc: 'Easy ways to get more from the cards you already have.' },
  { to: '/subscriptions', label: 'Subscriptions', short: 'Subscriptions', icon: RepeatIcon, desc: 'See which card pays for Netflix, Uber One and more.' },
  { to: '/report', label: 'Month & year report', short: 'Report', icon: ReportIcon, desc: 'A one-page look at what your cards gave you. Print it if you like.' },
  { to: '/buy-a-home', label: 'What it costs to buy a home', short: 'Buy a home', icon: HouseIcon, desc: 'Every cost, line by line, in all 50 states and DC.' },
  { to: '/calculators', label: 'Calculators', short: 'Calculators', icon: CalcIcon, desc: 'Mortgage, refinance, rent or buy, loans, cars, savings, retirement, pay and tips.', match: p => p.startsWith('/calculators') },
  { to: '/budget', label: 'Budget', short: 'Budget', icon: SavingsIcon, desc: 'Plan your month and see how much you have left to spend.' },
  { to: '/due', label: 'Due dates', short: 'Due dates', icon: EventIcon, desc: 'See when each card needs paying and how much of your limit you use.' },
  { to: '/applications', label: 'Card applications', short: 'Applications', icon: EventIcon, desc: 'Keep track of cards you applied for and the rules banks often use.' },
  { to: '/goals', label: 'Savings goals', short: 'Goals', icon: FlagIcon, desc: 'Save for something specific and see how you’re doing.' },
  { to: '/net-worth', label: 'Net worth', short: 'Net worth', icon: TrendingIcon, desc: 'What you own minus what you owe, month by month.' },
  { to: '/calendar', label: 'Reminders calendar', short: 'Calendar', icon: CalendarIcon, desc: 'See when your free money runs out, month by month.' },
  { to: '/near-me', label: 'Stores near me', short: 'Near me', icon: PinIcon, desc: 'The best of your cards for shops around you.' },
  { to: '/alerts', label: 'Store alerts', short: 'Alerts', icon: BellIcon, desc: 'Get a phone alert with the best card when you reach a favourite store.' },
  { to: '/planner', label: 'Find my best card combo', short: 'Best combo', icon: CalcIcon, desc: 'Tell us roughly what you spend. See what your cards earn you.' },
  { to: '/add-next', label: 'Which card should I get next?', short: 'Get next', icon: AddCircleIcon, desc: 'See which new card would add the most for you.' },
  { to: '/compare', label: 'Compare two cards', short: 'Compare', icon: ScaleIcon, desc: 'Put cards side by side.' },
  { to: '/trip', label: 'Planning a trip or big purchase?', short: 'Trip', icon: PlaneIcon, desc: 'Pick the best card for it.' },
  { to: '/rotating', label: 'Bonus stores that change every 3 months', short: 'Bonus stores', icon: RefreshIcon, desc: 'For cards like Discover it and Chase Freedom Flex.' },
  { to: '/bonuses', label: 'Welcome bonus tracker', short: 'Welcome bonus', icon: CelebrationIcon, desc: 'Keep track of spending for a new card’s welcome bonus.' },
  { to: '/points', label: 'What are my points worth?', short: 'Points', icon: CoinsIcon, desc: 'Turn your points into dollars.' },
  { to: '/transfers', label: 'Turn points into flights & hotels', short: 'Flights & hotels', icon: MapIcon, desc: 'See where your points can go.' },
  { to: '/backup', label: 'Save or move my cards', short: 'Backup', icon: SaveIcon, desc: 'Make a backup or send your cards to another phone.' },
  ...(authEnabled ? [{ to: '/account', label: 'My account', short: 'Account', icon: AccountIcon, desc: 'Sign in to keep your cards on all your devices.' }] : []),
  { to: '/about', label: 'How PerkPilot works', short: 'About', icon: InfoIcon, desc: 'What we do, privacy, and questions people ask.' },
];

export const DEFAULT_TITLE = 'PerkPilot — which credit card to use, and free money reminders';
/** Titles for routes whose title doesn't depend on data. Card / answer pages set their own. */
export const ROUTE_TITLES: Record<string, string> = {
  '/': 'Home', '/welcome': 'Welcome', '/add': 'Add cards', '/which-card': 'Which card?', '/free-money': 'Free money', '/more': 'More',
  '/progress': 'My progress', '/check-in': 'Weekly check-in', '/worth-it': 'Is my card worth it?', '/more-to-get': 'More you can get', '/subscriptions': 'Subscriptions', '/report': 'Month & year report',
  '/calendar': 'Reminders calendar', '/budget': 'Budget', '/due': 'Due dates', '/applications': 'Card applications', '/goals': 'Savings goals', '/net-worth': 'Net worth', '/backup': 'Save or move my cards', '/about': 'How PerkPilot works', '/privacy': 'Privacy',
  '/methodology': 'How we count', '/faq': 'Questions', '/disclaimer': 'Small print', '/terms': 'Terms of use', '/cookies': 'Cookies and storage', '/near-me': 'Stores near me', '/alerts': 'Store alerts', '/admin': 'Admin',
  '/calculators': 'Calculators', '/buy-a-home': 'What it really costs to buy a home', '/debts': 'My debts', '/payoff': 'Payoff plan', '/loans': 'Loan calculator', '/learn': 'Learn',
  '/account': 'My account', '/account/verified': 'Email confirmed', '/account/reset': 'Choose a new password',
  ...Object.fromEntries(TOOLS.map(t => [t.path, t.label])),
};
/** Section name for the top bar ("My cards", "Which card?", or a More page's name). */
export function sectionTitle(path: string): string {
  return ROUTE_TITLES[path] ?? (path.startsWith('/calculators/') ? 'Calculators' : undefined) ?? TABS.find(t => t.to !== '/more' && t.match!(path))?.label ?? 'PerkPilot';
}
/** document.title for a path, or null when the page sets its own (cards, answers). */
export function docTitle(path: string): string | null {
  if (path === '/') return DEFAULT_TITLE;
  const t = ROUTE_TITLES[path];
  return t ? `${t} · PerkPilot` : null;
}
