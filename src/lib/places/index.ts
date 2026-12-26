// Millions of US places (Overture Maps, open data), kept as small text files on our own site: data/places/<first letters>.txt.
// Only the file for the letters typed is loaded. Built by scripts/places; the copy in public/ is a tiny sample for development.
import { useEffect, useState } from 'react';
import type { CategoryId, Merchant } from '../schema';
import { fuzzyScore } from '../search';

export interface Place { name: string; kind: CategoryId; count: number; towns: string[] }
/** Keep in step with kind() in scripts/places/build.py. */
const KIND_CODE: Record<string, CategoryId> = { d: 'dining', g: 'groceries', f: 'gas', h: 'hotels', p: 'drugstore', o: 'other', e: 'entertainment', t: 'transit', v: 'travel' };

/** "The Joe's Pizza" → "joespizza". Same rule as key() in scripts/places/build.py. */
export const placeKey = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^the /, '').replace(/ /g, '');

export function parsePlaces(text: string): Place[] {
  return text.split('\n').flatMap(l => {
    const [name, k, n, towns = ''] = l.split('\t');
    return name && KIND_CODE[k] ? [{ name, kind: KIND_CODE[k], count: Number(n) || 1, towns: towns.split(';').filter(Boolean).map(t => t.replace(/ ([A-Z]{2})$/, ', $1')) }] : [];
  });
}

/** Best matches first: the whole name, then names that start with what was typed, then the same words in another form. */
export function rankPlaces(places: Place[], typed: string, max = 8): Place[] {
  const q = placeKey(typed);
  return places.map(p => {
    const k = placeKey(p.name);
    return { p, s: k === q ? 3 : k.startsWith(q) ? 2 : fuzzyScore(typed, p.name) > 0 ? 1 : 0 };
  }).filter(x => x.s).sort((a, b) => b.s - a.s || b.p.count - a.p.count || a.p.name.length - b.p.name.length).slice(0, max).map(x => x.p);
}

const url = (f: string) => `${import.meta.env.BASE_URL}data/places/${f}`;
let index: Promise<Set<string>> | undefined;
const files = new Map<string, Promise<Place[]>>();
const loadIndex = () => index ??= fetch(url('index.json')).then(async r => new Set(r.ok ? String(((await r.json()) as { files: string }).files).split(' ') : [])).catch(() => { index = undefined; return new Set<string>(); });

/** Places matching what was typed. Offline or not found = an empty list; the search still works without it. */
export async function findPlaces(typed: string, max?: number): Promise<Place[]> {
  const q = placeKey(typed); if (q.length < 3) return [];
  const have = await loadIndex();
  let f = q.slice(0, 14); while (f.length >= 2 && !have.has(f)) f = f.slice(0, -1);
  if (f.length < 2) return [];
  let file = files.get(f);
  if (!file) { file = fetch(url(`${f}.txt`)).then(async r => r.ok ? parsePlaces(await r.text()) : []).catch(() => { files.delete(f); return []; }); files.set(f, file); }
  return rankPlaces(await file, typed, max);
}

/** The place with exactly this name, if it is one kind of place (for the "Find my best card" button). */
export async function exactPlace(typed: string): Promise<Place | undefined> {
  const q = placeKey(typed); return (await findPlaces(typed)).find(p => placeKey(p.name) === q);
}

/** Places for a search box, a moment after typing stops. Leaves out stores already shown above. */
export function usePlaces(typed: string, shown: Merchant[]): Place[] {
  const [got, setGot] = useState<{ q: string; list: Place[] }>({ q: '', list: [] });
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => { void findPlaces(typed).then(list => { if (live) setGot({ q: typed, list }); }); }, 200);
    return () => { live = false; clearTimeout(t); };
  }, [typed]);
  const names = new Set(shown.flatMap(m => [m.name, ...m.aliases]).map(placeKey));
  // Until the new letters load, keep only the earlier matches that still fit, so the list doesn't blink.
  return (got.q === typed ? got.list : rankPlaces(got.list, typed)).filter(p => !names.has(placeKey(p.name)));
}

/** "Montclair, NJ" or "Montclair, NJ · Summit, NJ and 6 more towns". */
export function whereText(p: Place): string {
  if (!p.towns.length) return '';
  const two = p.towns.slice(0, 2), more = p.count - two.length;
  return more > 0 ? `${two.join(' · ')} and ${more.toLocaleString('en-US')} more ${more === 1 ? 'town' : 'towns'}` : two.join(' · ');
}
