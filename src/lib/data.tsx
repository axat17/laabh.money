import { setCardImageFile } from './cardImages';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { z } from 'zod';
import { CardImagesFile, cardImageSchema, type CardImage, Card as CardSchema, CategoriesFile, CurrenciesFile, MerchantsFile, Meta as MetaSchema, type Card, type Category, type CategoryId, type Currency, type Merchant } from './schema';

type MetaT = z.infer<typeof MetaSchema>;
export interface DataState {
  cards: Card[]; categories: Category[]; merchants: Merchant[]; currencies: Currency[]; meta: MetaT | null;
  loading: boolean; error: string | null; warnings: string[];
  cardById: (id: string) => Card | undefined;
  currencyById: (id: string) => Currency | undefined;
  categoryById: (id: CategoryId | string) => Category | undefined;
  reload: () => void;
}
const Ctx = createContext<DataState | null>(null);

async function getJson(name: string): Promise<unknown> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${name}.json`);
  if (!res.ok) throw new Error(`${name}.json: HTTP ${res.status}`);
  return res.json();
}

export async function loadAll(fetcher: (n: string) => Promise<unknown> = getJson) {
  const [c, cat, mer, cur, meta] = await Promise.all(['cards', 'categories', 'merchants', 'currencies', 'meta'].map(fetcher));
  const warnings: string[] = [];
  if (!Array.isArray(c)) throw new Error('cards.json is not a list');
  const cards: Card[] = [];
  for (const raw of c) {
    const r = CardSchema.safeParse(raw);
    if (r.success) cards.push(r.data); else warnings.push(`Skipped an invalid card (${(raw as { id?: string })?.id ?? 'unknown'}).`);
  }
  return {
    cards, warnings,
    categories: CategoriesFile.parse(cat), merchants: MerchantsFile.parse(mer),
    currencies: CurrenciesFile.parse(cur), meta: MetaSchema.parse(meta),
  };
}

/** card-images.json -> { cardId: image }. Never throws: missing/invalid file (or entries) just means generated art. */
export async function loadCardImages(fetcher: (n: string) => Promise<unknown> = getJson): Promise<Record<string, CardImage>> {
  try {
    const raw = await fetcher('card-images');
    const whole = CardImagesFile.safeParse(raw);
    if (whole.success) return whole.data;
    const out: Record<string, CardImage> = {};
    if (raw && typeof raw === 'object') for (const [id, v] of Object.entries(raw)) { const r = cardImageSchema.safeParse(v); if (r.success) out[id] = r.data; }
    return out;
  } catch { return {}; }
}

export function DataProvider({ children, preload }: { children: ReactNode; preload?: Awaited<ReturnType<typeof loadAll>> }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadAll>> | null>(preload ?? null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (preload) return;
    let live = true;
    setError(null);
    loadAll().then(d => live && setData(d)).catch(e => live && setError(e instanceof Error ? e.message : String(e)));
    return () => { live = false; };
  }, [tick, preload]);
  // Card pictures load after the cards are on screen; a failure just means generated art.
  const ready = !!data;
  useEffect(() => { if (ready) void loadCardImages().then(setCardImageFile); }, [ready, tick]);
  const reload = useCallback(() => { setData(null); setTick(t => t + 1); }, []);
  const value = useMemo<DataState>(() => {
    const cards = data?.cards ?? [], currencies = data?.currencies ?? [], categories = data?.categories ?? [];
    const cm = new Map(cards.map(c => [c.id, c])), um = new Map(currencies.map(c => [c.id, c])), gm = new Map(categories.map(c => [c.id as string, c]));
    return {
      cards, categories, currencies, merchants: data?.merchants ?? [], meta: data?.meta ?? null,
      loading: !data && !error, error, warnings: data?.warnings ?? [],
      cardById: id => cm.get(id), currencyById: id => um.get(id), categoryById: id => gm.get(id), reload,
    };
  }, [data, error, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useData(): DataState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useData must be used inside <DataProvider>');
  return v;
}
