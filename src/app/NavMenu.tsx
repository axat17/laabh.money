// Lazy chunk: the sidebar / menu-drawer navigation, grouped Home / Tools / Money, plus one "More" link.
import { useLocation } from 'react-router-dom';
import { Divider, ListButton, ListIcon, ListText, Text } from '../ui';
import { AddCircleIcon, AddIcon, AppsIcon, BulbIcon, CalcIcon, CalendarIcon, PinIcon, PlaneIcon, ScaleIcon, VerifiedIcon } from '../ui/icons';
import { MORE_NAV, TABS, type NavItem } from './nav';
import { DEBT_NAV } from './debtNav';

const HOME: NavItem[] = [
  ...TABS.filter(t => t.to !== '/more').map(t => ({ ...t, match: t.to === '/' ? (p: string) => p === '/' || p.startsWith('/card/') : t.match })),
  { to: '/add', label: 'Add cards', icon: AddIcon, match: p => p === '/add' },
  { ...MORE_NAV.find(n => n.to === '/progress')!, match: p => p === '/progress' || p === '/check-in' },
];
const TOOLS: NavItem[] = [
  { to: '/worth-it', label: 'Is my card worth it?', short: 'Worth it?', icon: VerifiedIcon },
  { to: '/more-to-get', label: 'More you can get', short: 'More to get', icon: BulbIcon },
  { to: '/compare', label: 'Compare two cards', short: 'Compare cards', icon: ScaleIcon },
  { to: '/add-next', label: 'Which card should I get next?', short: 'Card to get next', icon: AddCircleIcon },
  { to: '/trip', label: 'Planning a trip or big purchase?', short: 'Trip planner', icon: PlaneIcon },
  { to: '/planner', label: 'Find my best card combo', short: 'Best card combo', icon: CalcIcon },
  { to: '/near-me', label: 'Stores near me', short: 'Near me', icon: PinIcon },
];
const MONEY: NavItem[] = [
  MORE_NAV.find(n => n.to === '/calculators')!,
  MORE_NAV.find(n => n.to === '/buy-a-home')!,
  ...DEBT_NAV.filter(d => d.to !== '/learn'),
  MORE_NAV.find(n => n.to === '/budget')!,
  MORE_NAV.find(n => n.to === '/due')!,
  MORE_NAV.find(n => n.to === '/applications')!,
  MORE_NAV.find(n => n.to === '/goals')!,
  MORE_NAV.find(n => n.to === '/net-worth')!,
  { to: '/calendar', label: 'Reminders calendar', short: 'Calendar', icon: CalendarIcon },
  DEBT_NAV.find(d => d.to === '/learn')!,
];
const GROUPS = [{ id: 'home', label: 'Home', items: HOME }, { id: 'tools', label: 'Tools', items: TOOLS }, { id: 'money', label: 'Money', items: MONEY }];
const MORE = TABS.find(t => t.to === '/more')!;

const isOn = (it: NavItem, path: string) => (it.match ? it.match(path) : path === it.to);

function Item({ it, on, onNavigate }: { it: NavItem; on: boolean; onNavigate?: () => void }) {
  const Icon = it.icon;
  return (
    <ListButton detail={false} to={it.to} selected={on} onClick={onNavigate} aria-current={on ? 'page' : undefined}>
      <ListIcon><Icon size={20} color={on ? 'primary' : 'inherit'} /></ListIcon>
      <ListText primary={it.short ?? it.label} />
    </ListButton>
  );
}

export default function NavMenu({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Main">
      {GROUPS.map(g => (
        <div key={g.id} role="group" aria-labelledby={`nav-${g.id}`}>
          <Text variant="body2" component="div" color="secondary" id={`nav-${g.id}`} style={{ padding: '16px 20px 4px' }}>{g.label}</Text>
          {g.items.map(it => <Item key={it.to} it={it} on={isOn(it, pathname)} onNavigate={onNavigate} />)}
        </div>
      ))}
      <Divider />
      <div>
        <Item it={{ ...MORE, label: 'More tools & settings', short: 'More tools & settings', icon: AppsIcon }} on={pathname === '/more'} onNavigate={onNavigate} />
      </div>
    </nav>
  );
}
