import { useEffect } from 'react';
export function usePageTitle(title?: string) {
  useEffect(() => { document.title = title ? `${title} · Laabh` : 'Laabh — get the most from the cards you already have'; }, [title]);
}
