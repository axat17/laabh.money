// Network + location for "Stores near me". Only ever runs after the person taps the button.
import type { Merchant } from '../schema';
import { isNative } from '../native/platform';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../auth/config';
import { buildQuery, DEFAULT_RADIUS_M, MAX_RESULTS, parseOverpass, roundCoord, type NearbyStore } from './osm';

export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
/** Free public servers are often busy (429/504); one quick second pass over the list rescues most taps. */
const PASSES = 2;
/** Our own free relay (Supabase edge function) asks OpenStreetMap for us and caches answers; tried first when configured. */
export const RELAY_URL = SUPABASE_URL ? `${SUPABASE_URL}/functions/v1/nearby` : '';
/** Rounding to 0.01° moves the centre up to ~0.8 km, so we search a bit wider and filter by true distance locally. */
const ROUNDING_SLACK_M = 800;

export interface Position { lat: number; lon: number }
export class NearbyError extends Error {
  constructor(public kind: 'denied' | 'unavailable' | 'timeout' | 'network' | 'aborted', message: string) { super(message); }
}

/** Current position (coarse is plenty). Browser geolocation on the web, the Capacitor plugin in the apps. */
export async function getPosition(timeoutMs = 15_000): Promise<Position> {
  if (isNative()) {
    const { Geolocation } = await import('@capacitor/geolocation');
    try {
      const perm = await Geolocation.checkPermissions();
      if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
        const asked = await Geolocation.requestPermissions({ permissions: ['coarseLocation'] });
        if (asked.location !== 'granted' && asked.coarseLocation !== 'granted') throw new NearbyError('denied', 'Location permission was not given.');
      }
      const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 300_000 });
      return { lat: p.coords.latitude, lon: p.coords.longitude };
    } catch (e) {
      if (e instanceof NearbyError) throw e;
      const m = e instanceof Error ? e.message : String(e);
      throw new NearbyError(/denied|permission/i.test(m) ? 'denied' : 'unavailable', m);
    }
  }
  if (typeof navigator === 'undefined' || !navigator.geolocation) throw new NearbyError('unavailable', 'This browser cannot share your location.');
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      err => reject(new NearbyError(err.code === 1 ? 'denied' : err.code === 3 ? 'timeout' : 'unavailable', err.message || 'Could not get your location.')),
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 300_000 },
    );
  });
}

export interface FetchNearbyOpts {
  radiusM?: number; limit?: number; signal?: AbortSignal; timeoutMs?: number;
  fetcher?: typeof fetch; endpoints?: string[];
}
const cache = new Map<string, unknown>(); // in memory only; gone on reload

/** Query OpenStreetMap (Overpass) around a rounded point; tries each endpoint until one answers. */
export async function fetchNearby(pos: Position, merchants: Merchant[], opts: FetchNearbyOpts = {}): Promise<NearbyStore[]> {
  const radius = opts.radiusM ?? DEFAULT_RADIUS_M;
  const query = buildQuery(roundCoord(pos.lat), roundCoord(pos.lon), radius + ROUNDING_SLACK_M);
  let json = cache.get(query);
  if (!json) {
    const doFetch = opts.fetcher ?? fetch;
    let lastErr: unknown = null;
    const list = opts.endpoints ?? (RELAY_URL ? [RELAY_URL, ...OVERPASS_ENDPOINTS] : OVERPASS_ENDPOINTS);
    outer: for (let pass = 0; pass < PASSES; pass++) for (const url of list) {
      if (opts.signal?.aborted) throw new NearbyError('aborted', 'Cancelled.');
      const ctl = new AbortController();
      const onAbort = () => ctl.abort();
      opts.signal?.addEventListener('abort', onAbort);
      const timer = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 25_000);
      try {
        const relay = url === RELAY_URL && !!RELAY_URL;
        const res = await doFetch(url, relay
          ? { method: 'POST', body: JSON.stringify({ data: query }), signal: ctl.signal, headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY } }
          : { method: 'POST', body: new URLSearchParams({ data: query }), signal: ctl.signal, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const parsed = await res.json() as { elements?: unknown; remark?: unknown };
        // Overpass answers 200 with an empty list and a "remark" when it timed out; that is a failure, not "no stores".
        if (!parsed || !Array.isArray(parsed.elements) || (typeof parsed.remark === 'string' && /error|timed out|out of memory|too busy|rate/i.test(parsed.remark))) throw new Error('Overpass gave no usable answer');
        json = parsed;
        break outer;
      } catch (e) {
        if (opts.signal?.aborted) throw new NearbyError('aborted', 'Cancelled.');
        lastErr = e;
      } finally {
        clearTimeout(timer);
        opts.signal?.removeEventListener('abort', onAbort);
      }
    }
    if (!json) throw new NearbyError('network', lastErr instanceof Error ? lastErr.message : 'Could not reach OpenStreetMap.');
    cache.set(query, json);
  }
  return parseOverpass(json, pos, merchants, Infinity).filter(s => s.distanceM <= radius).slice(0, opts.limit ?? MAX_RESULTS);
}
export const _clearNearbyCache = () => cache.clear();

let extra: Promise<Merchant[]> | null = null;
/** Optional bigger store list (public/data/merchants-more.json) from our own site; missing file = []. */
export function loadMoreMerchants(fetcher: typeof fetch = fetch): Promise<Merchant[]> {
  return (extra ??= (async () => {
    try {
      const res = await fetcher(`${import.meta.env.BASE_URL}data/merchants-more.json`);
      if (!res.ok) return [];
      const { MerchantsFile } = await import('../schema');
      const r = MerchantsFile.safeParse(await res.json());
      return r.success ? r.data : [];
    } catch { return []; }
  })());
}
