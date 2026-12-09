// Navigation + route titles for the app shell (sidebar, rail, tab bar, top bar, command palette, document titles).
import {
  BadgeCheck, BellRing, Calculator, CalendarDays, FileText, Lightbulb, Repeat, CirclePlus, Coins, Gift, House, Info, LayoutGrid, Map, PartyPopper, Plane, RefreshCw, Save, Scale, Sparkles, UserRound, type LucideIcon, MapPin } from 'lucide-react';
import { TOOLS } from '../features/tools/registry';
import { authEnabled } from '../lib/auth/config';

export interface NavItem { to: string; label: string; short?: string; icon: LucideIcon; desc?: string; match?: (p: string) => boolean }
/** Home, Which card?, Free money + a quiet "More" (docs/UX-SPEC.md): the phone's bottom tab bar. */
export const TABS: NavItem[] = [
  { to: '/', label: 'Home', icon: House, match: p => p === '/' || p === '/add' || p.startsWith('/card/') },
  { to: '/which-card', label: 'Which card?', icon: Sparkles, match: p => p.startsWith('/which-card') },
  { to: '/free-money', label: 'Free money', icon: Gift, match: p => p.startsWith('/free-money') },
  { to: '/more', label: 'More', icon: LayoutGrid, match: () => true },
];
export const activeTab = (path: string) => TABS.find(t => t.match!(path))!.to;

/** Everything under "More" (also the sidebar's second group on desktop). */
export const MORE_NAV: NavItem[] = [
  { to: '/worth-it', label: 'Is my card worth it?', short: 'Worth it?', icon: BadgeCheck, desc: 'See if a card gives you back more than its yearly fee.' },
  { to: '/more-to-get', label: 'More you can get', short: 'More to get', icon: Lightbulb, desc: 'Easy ways to get more from the cards you already have.' },
  { to: '/subscriptions', label: 'Subscriptions', short: 'Subscriptions', icon: Repeat, desc: 'See which card pays for Netflix, Uber One and more.' },
  { to: '/report', label: 'Month & year report', short: 'Report', icon: FileText, desc: 'A one-page look at what your cards gave you. Print it if you like.' },
  { to: '/calendar', label: 'Reminders calendar', short: 'Calendar', icon: CalendarDays, desc: 'See when your free money runs out, month by month.' },
  { to: '/near-me', label: 'Stores near me', short: 'Near me', icon: MapPin, desc: 'The best of your cards for shops around you.' },
  { to: '/alerts', label: 'Store alerts', short: 'Alerts', icon: BellRing, desc: 'Get a phone alert with the best card when you reach a favourite store.' },
  { to: '/planner', label: 'Find my best card combo', short: 'Best combo', icon: Calculator, desc: 'Tell us roughly what you spend. See what your cards earn you.' },
  { to: '/add-next', label: 'Which card should I get next?', short: 'Get next', icon: CirclePlus, desc: 'See which new card would add the most for you.' },
  { to: '/compare', label: 'Compare two cards', short: 'Compare', icon: Scale, desc: 'Put cards side by side.' },
  { to: '/trip', label: 'Planning a trip or big purchase?', short: 'Trip', icon: Plane, desc: 'Pick the best card for it.' },
  { to: '/rotating', label: 'Bonus stores that change every 3 months', short: 'Bonus stores', icon: RefreshCw, desc: 'For cards like Discover it and Chase Freedom Flex.' },
  { to: '/bonuses', label: 'Welcome bonus tracker', short: 'Welcome bonus', icon: PartyPopper, desc: 'Keep track of spending for a new card’s welcome bonus.' },
  { to: '/points', label: 'What are my points worth?', short: 'Points', icon: Coins, desc: 'Turn your points into dollars.' },
  { to: '/transfers', label: 'Turn points into flights & hotels', short: 'Flights & hotels', icon: Map, desc: 'See where your points can go.' },
  { to: '/backup', label: 'Save or move my cards', short: 'Backup', icon: Save, desc: 'Make a backup or send your cards to another phone.' },
  ...(authEnabled ? [{ to: '/account', label: 'My account', short: 'Account', icon: UserRound, desc: 'Sign in to keep your cards on all your devices.' }] : []),
  { to: '/about', label: 'How PerkPilot works', short: 'About', icon: Info, desc: 'What we do, privacy, and questions people ask.' },
];

export const DEFAULT_TITLE = 'PerkPilot — which credit card to use, and free money reminders';
/** Titles for routes whose title doesn't depend on data. Card / answer pages set their own. */
export const ROUTE_TITLES: Record<string, string> = {
  '/': 'Home', '/add': 'Add cards', '/which-card': 'Which card?', '/free-money': 'Free money', '/more': 'More',
  '/worth-it': 'Is my card worth it?', '/more-to-get': 'More you can get', '/subscriptions': 'Subscriptions', '/report': 'Month & year report',
  '/calendar': 'Reminders calendar', '/backup': 'Save or move my cards', '/about': 'How PerkPilot works', '/privacy': 'Privacy',
  '/methodology': 'How we count', '/faq': 'Questions', '/disclaimer': 'Small print', '/terms': 'Terms of use', '/cookies': 'Cookies and storage', '/near-me': 'Stores near me', '/alerts': 'Store alerts', '/admin': 'Admin',
  '/debts': 'My debts', '/payoff': 'Payoff plan', '/loans': 'Loan calculator', '/learn': 'Learn',
  '/account': 'My account', '/account/verified': 'Email confirmed', '/account/reset': 'Choose a new password',
  ...Object.fromEntries(TOOLS.map(t => [t.path, t.label])),
};
/** Section name for the top bar ("My cards", "Which card?", or a More page's name). */
export function sectionTitle(path: string): string {
  return ROUTE_TITLES[path] ?? TABS.find(t => t.to !== '/more' && t.match!(path))?.label ?? 'PerkPilot';
}
/** document.title for a path, or null when the page sets its own (cards, answers). */
export function docTitle(path: string): string | null {
  if (path === '/') return DEFAULT_TITLE;
  const t = ROUTE_TITLES[path];
  return t ? `${t} · PerkPilot` : null;
}
