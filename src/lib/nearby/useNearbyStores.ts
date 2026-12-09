import { useCallback, useEffect, useRef, useState } from 'react';
import { useData } from '../data';
import type { Merchant } from '../schema';
import { roundCoord, type NearbyStore } from './osm';
import { fetchNearby, getPosition, loadMoreMerchants, NearbyError } from './overpass';

export type NearbyStatus = 'idle' | 'locating' | 'loading' | 'done' | 'denied' | 'unavailable' | 'error';
export interface UseNearbyStores {
  status: NearbyStatus;
  stores: NearbyStore[];
  /** Where the lookup was made, rounded to ~1 km (what the map circle is centred on). */
  origin: { lat: number; lon: number } | null;
  /** Plain-language problem, when status is denied/unavailable/error. */
  error: string | null;
  /** Ask for location (permission prompt) and look up stores. Call ONLY from a button tap. */
  request: (opts?: { radiusM?: number }) => Promise<void>;
  cancel: () => void;
}
const MESSAGES: Record<NearbyError['kind'], string> = {
  denied: 'Location is turned off for PerkPilot. You can turn it on in your settings, or pick a store by name.',
  unavailable: 'We could not find where you are. Try again, or pick a store by name.',
  timeout: 'Finding your location took too long. Try again.',
  network: 'Could not reach OpenStreetMap. Check your internet and try again.',
  aborted: '',
};

/**
 * Stores near me. Nothing happens (no location, no network) until request() is called.
 *   const { status, stores, error, request } = useNearbyStores();
 *   stores: [{ id, name, category, caveat?, distanceM, merchant?, address?, lat, lon }] sorted by distance (max 60)
 * Then rank cards per store with rankForStore(cards, store.merchant ?? {name, category, aliases: [], overrides: []}, ...).
 */
export function useNearbyStores(): UseNearbyStores {
  const { merchants } = useData();
  const [status, setStatus] = useState<NearbyStatus>('idle');
  const [stores, setStores] = useState<NearbyStore[]>([]);
  const [origin, setOrigin] = useState<{ lat: number; lon: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);

  const cancel = useCallback(() => { ctl.current?.abort(); ctl.current = null; setStatus(s => (s === 'locating' || s === 'loading' ? 'idle' : s)); }, []);
  const request = useCallback(async (opts: { radiusM?: number } = {}) => {
    ctl.current?.abort();
    const c = (ctl.current = new AbortController());
    setError(null);
    setStatus('locating');
    try {
      const pos = await getPosition();
      if (c.signal.aborted) return;
      setOrigin({ lat: roundCoord(pos.lat), lon: roundCoord(pos.lon) });
      setStatus('loading');
      const more = await loadMoreMerchants();
      const all: Merchant[] = more.length ? [...merchants, ...more.filter(m => !merchants.some(x => x.name === m.name))] : merchants;
      const found = await fetchNearby(pos, all, { radiusM: opts.radiusM, signal: c.signal });
      if (c.signal.aborted) return;
      setStores(found);
      setStatus('done');
    } catch (e) {
      if (c.signal.aborted) return;
      const kind = e instanceof NearbyError ? e.kind : 'error';
      if (kind === 'aborted') return;
      setError(kind === 'error' ? 'Something went wrong. Try again.' : MESSAGES[kind]);
      setStatus(kind === 'denied' ? 'denied' : kind === 'unavailable' || kind === 'timeout' ? 'unavailable' : 'error');
    }
  }, [merchants]);
  return { status, stores, origin, error, request, cancel };
}
