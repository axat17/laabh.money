import type { ReactNode } from 'react';
import { CreditCard, Gift, PartyPopper, Search, TriangleAlert, WifiOff, CalendarDays, type LucideIcon } from 'lucide-react';

export type EmptyArt = 'cards' | 'search' | 'gift' | 'calendar' | 'error' | 'offline' | 'done';
const ICONS: Record<EmptyArt, LucideIcon> = { cards: CreditCard, search: Search, gift: Gift, calendar: CalendarDays, error: TriangleAlert, offline: WifiOff, done: PartyPopper };

/**
 * Friendly "nothing here yet" / problem block: gold-ringed icon + serif title + one line + the next step.
 *   <EmptyState art="cards" title="No cards yet" action={<Button type="primary">Add my cards</Button>}>Add your cards first.</EmptyState>
 */
export function EmptyState({ art = 'cards', title, titleAs: H = 'h2', children, action, compact, className, role }: {
  art?: EmptyArt; title: ReactNode; titleAs?: 'h1' | 'h2' | 'h3'; children?: ReactNode; action?: ReactNode; compact?: boolean; className?: string; role?: 'status' | 'alert';
}) {
  const Icon = ICONS[art];
  return (
    <div className={`pp-empty${compact ? ' is-compact' : ''} art-${art}${className ? ' ' + className : ''}`} role={role}>
      <span className="pp-empty-icon" aria-hidden="true"><Icon size={compact ? 26 : 32} strokeWidth={1.5} /></span>
      <H className="pp-empty-title">{title}</H>
      {children && <div className="pp-empty-text pp-what">{children}</div>}
      {action && <div className="pp-empty-action">{action}</div>}
    </div>
  );
}
