import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { toYMD } from '../../lib/dates';
import { fx } from '../../test/fixtures';
import { DataProvider } from '../../lib/data';
import { createWalletStore, emptyWallet, type KV } from '../../lib/store';
import { setWalletStore } from '../../lib/useWallet';
import { ToastProvider } from '../../components/common';
import WorthItPage from '../../pages/WorthItPage';
import MoreToGetPage from '../../pages/MoreToGetPage';
import ReportPage from '../../pages/ReportPage';
import SubscriptionsPage from '../../pages/SubscriptionsPage';
import { ScorePanel, UsageBar } from './shared';
import { TodayPanel } from './TodayPanel';

const mem = (): KV => { const m = new Map<string, string>(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); } }; };
const pre = { cards: fx.cards, categories: fx.categories, merchants: fx.merchants, currencies: fx.currencies, meta: fx.meta, warnings: [] as string[] };
function mount(ui: React.ReactElement, cardIds: string[], extra = {}) {
  const store = createWalletStore(mem());
  store.replace({ ...emptyWallet(), cardIds, ...extra });
  setWalletStore(store);
  const r = render(<MemoryRouter><ToastProvider><DataProvider preload={pre}>{ui}</DataProvider></ToastProvider></MemoryRouter>);
  return { store, ...r };
}
beforeEach(() => { window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never; });
afterEach(() => { cleanup(); setWalletStore(null); });

describe('v5 pages (empty states)', () => {
  it.each([['worth it', <WorthItPage />], ['more to get', <MoreToGetPage />], ['report', <ReportPage />], ['subscriptions', <SubscriptionsPage />]])('%s asks you to add a card', (_n, el) => {
    mount(el, []);
    expect(screen.getByText(/Add a card to see this|Add your cards first/)).toBeTruthy();
  });
});

describe('Is my card worth it?', () => {
  it('shows a verdict per card, the break-even line and the assumptions', () => {
    mount(<WorthItPage />, ['amex-gold', 'citi-double-cash']);
    expect(screen.getByRole('heading', { name: /Is my card worth it/ })).toBeTruthy();
    expect(screen.getByTestId('worth-amex-gold').textContent).toMatch(/Keep it|Think about it|Look at a cheaper card/);
    expect(screen.getByTestId('worth-citi-double-cash').textContent).toMatch(/no yearly fee/);
    expect(screen.getAllByText('How we figured this out').length).toBe(2);
    expect(screen.getAllByRole('slider')).toHaveLength(5);
  });
  it('moving a slider saves the spending and the numbers change', async () => {
    const { store } = mount(<WorthItPage />, ['amex-gold']);
    const before = screen.getByTestId('worth-net').textContent;
    fireEvent.keyDown(screen.getAllByRole('slider')[1], { key: 'End', keyCode: 35 });
    await waitFor(() => expect(store.getState().spendProfile.dining).toBeGreaterThan(250));
    expect(screen.getByTestId('worth-net').textContent).not.toBe(before);
  });
});

describe('More you can get', () => {
  it('lists unused credits for a returning person', () => {
    mount(<MoreToGetPage />, ['amex-gold', 'amex-platinum']);
    expect(screen.getByText(/Free money you haven’t used yet/)).toBeTruthy();
    expect(screen.getAllByText(/waiting on your/).length).toBeGreaterThan(0);
  });
});

describe('Usage bar, score and Today', () => {
  it('shows "You used $10 of ..." after a tick', () => {
    mount(<UsageBar cardId="amex-gold" />, ['amex-gold'], { used: { [`amex-gold|uber-cash|${toYMD(new Date()).slice(0, 7)}`]: true } });
    expect(screen.getByTestId('card-usage').textContent).toMatch(/You used \$10 of \$/);
  });
  it('score panel: a number, 3 ways to improve', () => {
    mount(<ScorePanel />, ['amex-gold', 'citi-double-cash']);
    expect(screen.getByRole('progressbar', { name: /Score \d+ out of 100/ })).toBeTruthy();
    expect(screen.getAllByRole('listitem').filter(li => li.closest('ol')).length).toBe(3);
  });
  it('Today shows items and can be dismissed for the day (stored)', async () => {
    const { store } = mount(<TodayPanel />, ['amex-gold', 'citi-double-cash']);
    expect(screen.getByTestId('today-panel')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Not today/ }));
    await waitFor(() => expect(screen.queryByTestId('today-panel')).toBeNull());
    expect(store.getState().settings.todayDismissed).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('Subscriptions', () => {
  it('picking one shows the card that pays, or the best card to use', async () => {
    mount(<SubscriptionsPage />, ['amex-gold', 'citi-double-cash']);
    fireEvent.click(await screen.findByRole('button', { name: /DashPass/ }));
    expect((await screen.findByRole('heading', { name: 'DashPass' })).closest('[data-testid^="sub-"]')!.textContent).toMatch(/Pay with your .* back for every \$100/);
  });
});

describe('Report', () => {
  it('has the numbers and a print button', () => {
    mount(<ReportPage />, ['amex-gold']);
    expect(screen.getByTestId('report-used')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Print or save as PDF/ })).toBeTruthy();
  });
});
