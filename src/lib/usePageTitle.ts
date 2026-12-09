import { useEffect } from 'react';
/** Sets document.title ("<title> · PerkPilot"). `skip` leaves it alone (the page sets its own). */
export function usePageTitle(title?: string, skip = false) {
  useEffect(() => { if (!skip) document.title = title ? `${title} · PerkPilot` : 'PerkPilot — which credit card to use, and free money reminders'; }, [title, skip]);
}
