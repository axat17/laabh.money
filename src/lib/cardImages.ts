// Real card pictures: issuer-hosted URLs only (public/data/card-images.json, or a card's own `image` from the catalog).
// Nothing is downloaded or hosted by us; the browser loads the URL directly, and only while "Show real card pictures" is on.
import { useSyncExternalStore } from 'react';
import { isAllowedImage } from './imageHosts';
import type { Card, CardImage } from './schema';
import { getWalletStore } from './useWallet';

export { isAllowedImage };

let file: Record<string, CardImage> = {};
let version = 0;
const failed = new Set<string>();   // URLs that failed to load this session: never retried
const loaded = new Set<string>();   // URLs that already loaded: no skeleton on the next mount
const subs = new Set<() => void>();
const bump = () => { version++; subs.forEach(f => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export function setCardImageFile(m: Record<string, CardImage>) { file = m; bump(); }
export function markImageFailed(url: string) { if (!failed.has(url)) { failed.add(url); bump(); } }
export function markImageLoaded(url: string) { loaded.add(url); }
export const imageAlreadyLoaded = (url: string) => loaded.has(url);
export function resetCardImagesForTests() { file = {}; failed.clear(); loaded.clear(); bump(); }

/** The picture for a card (its own `image` wins over the file), or null if none / not allowed / failed before. */
export function pickImage(card: Pick<Card, 'id' | 'image'>): CardImage | null {
  const e = card.image ?? file[card.id];
  return e && isAllowedImage(e) && !failed.has(e.url) ? e : null;
}

const settingOn = () => getWalletStore().getState().settings.showPictures !== false;
export function useCardImage(card: Pick<Card, 'id' | 'image'>): CardImage | null {
  useSyncExternalStore(subscribe, () => version);
  const on = useSyncExternalStore(getWalletStore().subscribe, settingOn);
  return on ? pickImage(card) : null;
}

/** True when pictures are switched on and we know of at least one (for the small "belong to their issuers" footnote). */
export function usePicturesAvailable(): boolean {
  useSyncExternalStore(subscribe, () => version);
  const on = useSyncExternalStore(getWalletStore().subscribe, settingOn);
  return on && Object.keys(file).length > 0;
}
