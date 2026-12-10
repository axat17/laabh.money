// Lazy chunk: the sidebar / menu-sheet navigation, grouped Home / Tools / Money, plus one "More" link (no duplicate More).
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CalendarDays, CirclePlus, Plus, Scale, BadgeCheck, Plane, MapPin, Calculator, Lightbulb, LayoutGrid } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Logo } from '../components/Logo';
import { TABS, type NavItem } from './nav';
import { DEBT_NAV } from './debtNav';

const HOME: NavItem[] = [
  ...TABS.filter(t => t.to !== '/more').map(t => ({ ...t, match: t.to === '/' ? (p: string) => p === '/' || p.startsWith('/card/') : t.match })),
  { to: '/add', label: 'Add cards', icon: Plus, match: p => p === '/add' },
];
const TOOLS: NavItem[] = [
  { to: '/worth-it', label: 'Is my card worth it?', short: 'Worth it?', icon: BadgeCheck },
  { to: '/more-to-get', label: 'More you can get', short: 'More to get', icon: Lightbulb },
  { to: '/compare', label: 'Compare two cards', short: 'Compare cards', icon: Scale },
  { to: '/add-next', label: 'Which card should I get next?', short: 'Card to get next', icon: CirclePlus },
  { to: '/trip', label: 'Planning a trip or big purchase?', short: 'Trip planner', icon: Plane },
  { to: '/planner', label: 'Find my best card combo', short: 'Best card combo', icon: Calculator },
  { to: '/near-me', label: 'Stores near me', short: 'Near me', icon: MapPin },
];
const MONEY: NavItem[] = [
  ...DEBT_NAV.filter(d => d.to !== '/learn'),
  { to: '/calendar', label: 'Reminders calendar', short: 'Calendar', icon: CalendarDays },
  DEBT_NAV.find(d => d.to === '/learn')!,
];
const GROUPS = [{ id: 'home', label: 'Home', items: HOME }, { id: 'tools', label: 'Tools', items: TOOLS }, { id: 'money', label: 'Money', items: MONEY }];
const MORE = TABS.find(t => t.to === '/more')!;

const isOn = (it: NavItem, path: string) => (it.match ? it.match(path) : path === it.to);

function Item({ it, on, compact, onNavigate }: { it: NavItem; on: boolean; compact?: boolean; onNavigate?: () => void }) {
  const label = it.short ?? it.label;
  return (
    <Link to={it.to} onClick={onNavigate} aria-current={on ? 'page' : undefined} aria-label={compact ? label : undefined} title={compact ? label : undefined}
      className={cn('flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] no-underline transition-colors hover:bg-accent', compact && 'justify-center px-0', on ? 'bg-nav-active font-semibold text-foreground' : 'text-foreground/85')}>
      <it.icon size={20} strokeWidth={on ? 2.25 : 1.75} aria-hidden="true" className={cn('shrink-0', on ? 'text-brand-text' : 'text-muted-foreground')} />
      {!compact && <span className="truncate">{label}</span>}
    </Link>
  );
}

export default function NavMenu({ onNavigate, compact }: { onNavigate?: () => void; compact?: boolean }) {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 pb-3">
      {GROUPS.map(g => (
        <div key={g.id} role="group" aria-labelledby={compact ? undefined : `nav-${g.id}`} aria-label={compact ? g.label : undefined} className="flex flex-col gap-0.5">
          {!compact && <div id={`nav-${g.id}`} className="px-3 pt-4 pb-1 text-xs font-semibold tracking-[.14em] text-muted-foreground uppercase">{g.label}</div>}
          {compact && <div className="my-1 h-px bg-border" aria-hidden="true" />}
          {g.items.map(it => <Item key={it.to} it={it} on={isOn(it, pathname)} compact={compact} onNavigate={onNavigate} />)}
        </div>
      ))}
      <div className="mt-2 border-t pt-2">
        <Item it={{ ...MORE, label: 'More tools & settings', short: compact ? 'More' : 'More tools & settings', icon: LayoutGrid }} on={pathname === '/more'} compact={compact} onNavigate={onNavigate} />
      </div>
    </nav>
  );
}

export function NavDrawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <Sheet open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <SheetContent side="left" closeLabel="Close menu" className="gap-0 p-0" aria-describedby={undefined}>
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <SheetDescription className="sr-only">Pages in PerkPilot</SheetDescription>
        <div className="p-4"><Logo /></div>
        <NavMenu onNavigate={onClose} />
        {children}
      </SheetContent>
    </Sheet>
  );
}
