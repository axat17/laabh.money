import { useEffect } from 'react';
/** Sets document.title ("<title> · Laabh"). `skip` leaves it alone (the page sets its own). */
export function usePageTitle(title?: string, skip = false) {
  useEffect(() => { if (!skip) document.title = title ? `${title} · Laabh` : 'Laabh — which credit card to use, and free money reminders'; }, [title, skip]);
}
