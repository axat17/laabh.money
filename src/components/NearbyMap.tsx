// The map (MapLibre GL + OpenFreeMap tiles). Loaded ONLY after the person taps "Show map" (lazy chunk).
// Pins are real <button>s so they are reachable with the keyboard; the list view stays as the accessible alternative.
import { useEffect, useMemo, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// Let Vite bundle MapLibre's worker as its own file (it ships as an ES module with a shared chunk).
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { NearbyStore } from '../lib/nearby';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { useTheme } from '../theme/mode';

maplibregl.setWorkerUrl(workerUrl);

export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
export const MAP_ATTRIBUTION = '© OpenMapTiles © OpenStreetMap contributors';
const CIRCLE_RADIUS_M = 1000;

/** A ~1 km circle as GeoJSON (64 points). */
export function circlePolygon(lat: number, lon: number, radiusM = CIRCLE_RADIUS_M, steps = 64): { type: 'Feature'; properties: Record<string, never>; geometry: { type: 'Polygon'; coordinates: [number, number][][] } } {
  const coords: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    coords.push([lon + (radiusM * Math.cos(a)) / (111320 * Math.cos((lat * Math.PI) / 180)), lat + (radiusM * Math.sin(a)) / 110540]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [coords] } };
}

export interface NearbyMapProps {
  origin: { lat: number; lon: number };
  stores: NearbyStore[];
  isFav: (s: NearbyStore) => boolean;
  onSelect: (s: NearbyStore) => void;
}

export default function NearbyMap({ origin, stores, isFav, onSelect }: NearbyMapProps) {
  const el = useRef<HTMLDivElement>(null);
  const [mode] = useTheme();
  // map markers need real colours (not CSS variables): blue for "you" and for stores with one of your cards, green for saved stores
  const p = useMemo(() => (mode === 'dark' ? { primary: '#60A5FA', yellow: '#5FCB8A' } : { primary: '#2563EB', yellow: '#15703A' }), [mode]);
  const select = useRef(onSelect); select.current = onSelect;
  const fav = useRef(isFav); fav.current = isFav;

  useEffect(() => {
    if (!el.current) return;
    const map = new maplibregl.Map({ container: el.current, style: MAP_STYLE_URL, center: [origin.lon, origin.lat], zoom: 13.4, attributionControl: false, cooperativeGestures: true });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => map.resize());
    ro?.observe(el.current);
    map.on('load', () => {
      map.resize();
      map.addSource('you', { type: 'geojson', data: circlePolygon(origin.lat, origin.lon) });
      map.addLayer({ id: 'you-fill', type: 'fill', source: 'you', paint: { 'fill-color': p.primary, 'fill-opacity': 0.1 } });
      map.addLayer({ id: 'you-line', type: 'line', source: 'you', paint: { 'line-color': p.primary, 'line-width': 2 } });
    });
    const markers = stores.map(s => {
      const b = document.createElement('button');
      b.type = 'button';
      const f = fav.current(s);
      b.setAttribute('aria-label', `${s.name}${f ? ', saved' : ''}. Open details`);
      const hasCard = !!s.merchant;
      b.style.cssText = `width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid #fff;cursor:pointer;padding:0;background:${f || !hasCard ? p.yellow : p.primary};box-shadow:0 1px 4px rgba(0,0,0,.35)`;
      b.addEventListener('click', () => select.current(s));
      return new maplibregl.Marker({ element: b, anchor: 'bottom' }).setLngLat([s.lon, s.lat]).addTo(map);
    });
    const dot = document.createElement('div');
    dot.setAttribute('aria-hidden', 'true');
    dot.style.cssText = `width:14px;height:14px;border-radius:50%;background:${p.primary};border:3px solid #fff;box-shadow:0 0 0 2px ${p.primary}`;
    markers.push(new maplibregl.Marker({ element: dot }).setLngLat([origin.lon, origin.lat]).addTo(map));
    return () => { ro?.disconnect(); markers.forEach(m => m.remove()); map.remove(); };
  }, [origin.lat, origin.lon, stores, p]);

  return (
    <Box>
      <Box ref={el} role="region" aria-label="Map of stores near you. The same stores are in the list view." sx={{ height: 'min(60vh, 420px)', width: '100%', borderRadius: 1, overflow: 'hidden' }} data-testid="nearby-map" />
      <Typography variant="body2" color="text.secondary">{MAP_ATTRIBUTION}. Tiles from <Link href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">OpenFreeMap</Link>.</Typography>
    </Box>
  );
}
