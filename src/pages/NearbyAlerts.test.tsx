import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fx } from '../test/fixtures';
import { DataProvider } from '../lib/data';
import { createWalletStore, emptyWallet, type KV } from '../lib/store';
import { setWalletStore } from '../lib/useWallet';
import { ToastProvider } from '../components/common';
import type { NearbyStore } from '../lib/nearby';

const costco = fx.merchants.find(m => m.name === 'Costco')!;
const stores: NearbyStore[] = [
  { id: 'node/1', name: 'Costco Wholesale', category: 'wholesale-clubs', distanceM: 300, merchant: costco, lat: 40.7128, lon: -74.006 },
  { id: 'node/2', name: 'Corner Deli', category: 'groceries', distanceM: 120, lat: 40.713, lon: -74.007 },
];
vi.mock('../lib/nearby/useNearbyStores', () => ({
  useNearbyStores: () => ({ status: 'done', stores, origin: { lat: 40.71, lon: -74.01 }, error: null, request: vi.fn(), cancel: vi.fn() }),
}));
// The map library is mocked: this proves the toggle, the lazy load and the pin -> favourite flow without MapLibre in jsdom.
const mapLoaded = vi.fn();
vi.mock('../components/NearbyMap', () => { mapLoaded(); return { default: (p: { stores: NearbyStore[]; onSelect: (s: NearbyStore) => void }) => <div data-testid="fake-map">{p.stores.map(s => <button key={s.id} onClick={() => p.onSelect(s)}>pin {s.name}</button>)}</div> }; });

import NearbyPage from './NearbyPage';
import AlertsPage from './AlertsPage';

const mem = (): KV => { const m = new Map<string, string>(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); } }; };
const pre = { cards: fx.cards, categories: fx.categories, merchants: fx.merchants, currencies: fx.currencies, meta: fx.meta, warnings: [] as string[] };
function mount(ui: React.ReactElement, extra = {}) {
  const store = createWalletStore(mem());
  store.replace({ ...emptyWallet(), cardIds: ['amex-gold', 'chase-sapphire-preferred'], ...extra });
  setWalletStore(store);
  render(<MemoryRouter><ToastProvider><DataProvider preload={pre}>{ui}</DataProvider></ToastProvider></MemoryRouter>);
  return store;
}
beforeEach(() => { window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never; });
afterEach(() => { cleanup(); setWalletStore(null); });

describe('Near me: list / map toggle', () => {
  it('shows the list first with no map; "Show map" loads the map and a List/Map toggle appears', async () => {
    mount(<NearbyPage />);
    expect(screen.getByLabelText('Stores near you')).toBeTruthy();
    expect(screen.queryByTestId('fake-map')).toBeNull();
    expect(mapLoaded).not.toHaveBeenCalled(); // the map module is not even imported before the tap
    expect(screen.queryByText('Map')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Show map/ }));
    expect(await screen.findByTestId('fake-map')).toBeTruthy();
    expect(screen.queryByLabelText('Stores near you')).toBeNull();
    fireEvent.click(screen.getByText('List'));
    expect(screen.getByLabelText('Stores near you')).toBeTruthy();
    expect(screen.queryByTestId('fake-map')).toBeNull();
  });
  it('tapping a pin opens the store sheet; "Remind me here" saves a favourite and it can be removed', async () => {
    const store = mount(<NearbyPage />);
    fireEvent.click(screen.getByRole('button', { name: /Show map/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'pin Costco Wholesale' }));
    expect(await screen.findByText(/Use your .+ back per \$100/)).toBeTruthy();
    const remind = await screen.findAllByRole('button', { name: /Remind me here: Costco Wholesale/ });
    fireEvent.click(remind[0]);
    await waitFor(() => expect(store.getState().favourites).toHaveLength(1));
    expect(store.getState().favourites[0]).toMatchObject({ merchantId: 'Costco', lat: 40.713, lng: -74.006, radiusM: 150 });
    fireEvent.click((await screen.findAllByRole('button', { name: /Saved. Remove: Costco Wholesale/ }))[0]);
    await waitFor(() => expect(store.getState().favourites).toHaveLength(0));
  });
  it('list rows can save a favourite too (accessible alternative to the map)', async () => {
    const store = mount(<NearbyPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Remind me here: Corner Deli' }));
    await waitFor(() => expect(store.getState().favourites.map(f => f.merchantId)).toEqual(['Corner Deli']));
  });
});

describe('Store alerts page on the web', () => {
  it('explains that alerts need the app, disables the switch, and lists / removes favourites', async () => {
    const store = mount(<AlertsPage />, { favourites: [{ id: 'costco|40.713,-74.006', merchantId: 'Costco', name: 'Costco', category: 'wholesale-clubs', lat: 40.713, lng: -74.006, radiusM: 150 }] });
    expect(screen.getByText('Alerts need the PerkPilot app')).toBeTruthy();
    expect((screen.getByRole('switch', { name: 'Store alerts' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Favourite stores (1 of 15)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Costco' }));
    await waitFor(() => expect(store.getState().favourites).toHaveLength(0));
  });
});
