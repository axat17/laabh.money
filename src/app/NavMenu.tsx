// Lazy chunk: the sidebar / menu-drawer navigation, grouped Home / Tools / Money, plus one "More" link.
import { Link as RouterLink, useLocation } from 'react-router-dom';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import ListSubheader from '@mui/material/ListSubheader';
import Divider from '@mui/material/Divider';
import AddIcon from '@mui/icons-material/Add';
import CalendarIcon from '@mui/icons-material/CalendarMonth';
import AddCircleIcon from '@mui/icons-material/AddCircleOutlineOutlined';
import ScaleIcon from '@mui/icons-material/Balance';
import VerifiedIcon from '@mui/icons-material/Verified';
import PlaneIcon from '@mui/icons-material/Flight';
import PinIcon from '@mui/icons-material/PlaceOutlined';
import CalcIcon from '@mui/icons-material/Calculate';
import BulbIcon from '@mui/icons-material/LightbulbOutlined';
import AppsIcon from '@mui/icons-material/Apps';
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
    <ListItemButton component={RouterLink} to={it.to} selected={on} onClick={onNavigate} aria-current={on ? 'page' : undefined} sx={{ borderRadius: 1, minHeight: 44 }}>
      <ListItemIcon sx={{ minWidth: 40 }}><Icon fontSize="small" color={on ? 'primary' : 'inherit'} /></ListItemIcon>
      <ListItemText primary={it.short ?? it.label} slotProps={{ primary: { noWrap: true } }} />
    </ListItemButton>
  );
}

export default function NavMenu({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Main">
      {GROUPS.map(g => (
        <List key={g.id} dense component="div" role="group" aria-labelledby={`nav-${g.id}`} subheader={<ListSubheader id={`nav-${g.id}`} component="div" disableSticky>{g.label}</ListSubheader>} sx={{ px: 1 }}>
          {g.items.map(it => <Item key={it.to} it={it} on={isOn(it, pathname)} onNavigate={onNavigate} />)}
        </List>
      ))}
      <Divider />
      <List dense component="div" sx={{ px: 1 }}>
        <Item it={{ ...MORE, label: 'More tools & settings', short: 'More tools & settings', icon: AppsIcon }} on={pathname === '/more'} onNavigate={onNavigate} />
      </List>
    </nav>
  );
}
