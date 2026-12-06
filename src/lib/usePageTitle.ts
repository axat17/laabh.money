import { useEffect } from 'react';
export function usePageTitle(title?: string) {
  useEffect(() => { document.title = title ? `${title} · Laabh` : 'Laabh — which credit card to use, and free money reminders'; }, [title]);
}
