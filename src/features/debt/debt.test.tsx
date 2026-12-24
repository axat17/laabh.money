import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fx } from '../../test/fixtures';
import { DataProvider } from '../../lib/data';
import { createWalletStore, emptyWallet, type KV } from '../../lib/store';
import { setWalletStore } from '../../lib/useWallet';
import { ToastProvider } from '../../components/common';
import type { Debt } from '../../lib/debt/types';
import { draftToDebt } from './DebtSheet';
import MyDebtsPage from './MyDebtsPage';
import PayoffPage from './PayoffPage';
import LoansPage from './LoansPage';
import LearnPage from './LearnPage';
import DebtHomeCard from './HomeCard';

const mem = (): KV => { const m = new Map<string, string>(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); } }; };
const pre = { cards: fx.cards, categories: fx.categories, merchants: fx.merchants, currencies: fx.currencies, meta: fx.meta, warnings: [] as string[] };
const visa: Debt = { id: 'd1', name: 'Visa', type: 'card', balance: 4000, aprPct: 22, minPayment: 100, limit: 10000 };
const loan: Debt = { id: 'd2', name: 'Car loan', type: 'car', balance: 9000, aprPct: 5, minPayment: 250 };
function mount(ui: React.ReactElement, debts: Debt[] = [], path = '/') {
  const store = createWalletStore(mem());
  store.replace({ ...emptyWallet(), cardIds: ['amex-gold'], ...(debts.length ? { debts } : {}) });
  setWalletStore(store);
  const r = render(<MemoryRouter initialEntries={[path]}><ToastProvider><DataProvider preload={pre}><Routes><Route path="/" element={ui} /><Route path="/learn/:slug" element={ui} /><Route path="/learn" element={ui} /></Routes></DataProvider></ToastProvider></MemoryRouter>);
  return { store, ...r };
}
beforeEach(() => { window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never; });
afterEach(() => { cleanup(); setWalletStore(null); });

describe('draftToDebt (form rules)', () => {
  const ok = { name: 'Visa', type: 'card' as const, balance: 100, aprPct: 20, minPayment: 25, limit: null, dueDay: null, remind: false, originalAmount: null, termMonths: null };
  it('needs a name, balance, rate and smallest payment; zero is fine', () => {
    expect(draftToDebt({ ...ok, name: ' ', balance: null, aprPct: null, minPayment: null }, 'x')).toMatchObject({ ok: false });
    expect(draftToDebt({ ...ok, balance: 0, aprPct: 0, minPayment: 0 }, 'x').ok).toBe(true);
    expect(draftToDebt({ ...ok, aprPct: 120 }, 'x').ok).toBe(false);
  });
  it('keeps limit only for cards, loan details only for loans, reminder only with a due day', () => {
    const c = draftToDebt({ ...ok, limit: 5000, dueDay: 9, remind: true, originalAmount: 1000, termMonths: 12 }, 'x');
    expect(c.ok && c.debt).toMatchObject({ limit: 5000, dueDay: 9, remind: true }); expect(c.ok && 'originalAmount' in c.debt).toBe(false);
    const l = draftToDebt({ ...ok, type: 'car', limit: 5000, originalAmount: 20000, termMonths: 60, remind: true }, 'x');
    expect(l.ok && l.debt).toMatchObject({ originalAmount: 20000, termMonths: 60 }); expect(l.ok && 'limit' in l.debt).toBe(false); expect(l.ok && l.debt.remind).toBeUndefined();
  });
});

describe('My debts', () => {
  it('empty state has one friendly line and an "Add what you owe" button', () => {
    mount(<MyDebtsPage />);
    expect(screen.getByRole('heading', { name: 'My debts' })).toBeTruthy();
    expect(screen.getByText(/Add a card or loan/)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Add what you owe/ })).toHaveLength(1);
  });
  it('adding: asks for the 4 things, shows plain errors, then saves and shows totals', async () => {
    const { store } = mount(<MyDebtsPage />);
    fireEvent.click(screen.getByRole('button', { name: /Add what you owe/ }));
    const dlg = await screen.findByRole('dialog');
    expect(within(dlg).getByLabelText('Name')).toBeTruthy();
    expect(within(dlg).getByLabelText('How much you owe')).toBeTruthy();
    expect(within(dlg).getByLabelText('Yearly interest rate')).toBeTruthy();
    expect(within(dlg).getByLabelText('Smallest monthly payment')).toBeTruthy();
    fireEvent.click(within(dlg).getByRole('button', { name: 'Add' }));
    expect((await within(dlg).findAllByRole('alert')).length).toBeGreaterThan(1);
    expect(store.getState().debts).toBeUndefined();
    fireEvent.change(within(dlg).getByLabelText('Name'), { target: { value: 'Visa' } });
    fireEvent.change(within(dlg).getByLabelText('How much you owe'), { target: { value: '2500' } });
    fireEvent.change(within(dlg).getByLabelText('Yearly interest rate'), { target: { value: '19.99' } });
    fireEvent.change(within(dlg).getByLabelText('Smallest monthly payment'), { target: { value: '75' } });
    fireEvent.click(within(dlg).getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(store.getState().debts).toHaveLength(1));
    expect(store.getState().debts![0]).toMatchObject({ name: 'Visa', type: 'card', balance: 2500, aprPct: 19.99, minPayment: 75 });
    expect((await screen.findAllByText('$2,500')).length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Totals').textContent).toMatch(/average rate 20%/);
  });
  it('warns when the smallest payment does not cover the interest', async () => {
    mount(<MyDebtsPage />);
    fireEvent.click(screen.getByRole('button', { name: /Add what you owe/ }));
    const dlg = await screen.findByRole('dialog');
    fireEvent.change(within(dlg).getByLabelText('How much you owe'), { target: { value: '10000' } });
    fireEvent.change(within(dlg).getByLabelText('Yearly interest rate'), { target: { value: '24' } });
    fireEvent.change(within(dlg).getByLabelText('Smallest monthly payment'), { target: { value: '150' } });
    expect((await within(dlg).findByRole('status')).textContent).toMatch(/doesn’t cover the interest \(\$200\.00 a month\)/);
  });
  it('lists debts with totals row, utilization in plain words, and delete with undo', async () => {
    const { store } = mount(<MyDebtsPage />, [visa, loan]);
    expect(screen.getByText('$13,000')).toBeTruthy();
    expect(screen.getByLabelText('Totals').textContent).toMatch(/Smallest payments \$350\/month · average rate 10\.2%/);
    expect(screen.getAllByRole('meter').length).toBe(2);                       // overall + the card
    expect(screen.getByText(/40% of your \$10,000 limit · A bit high/)).toBeTruthy();
    expect(screen.getByText('Cards are 40% full')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Visa' }));
    await waitFor(() => expect(store.getState().debts).toHaveLength(1));
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(store.getState().debts!.map(d => d.name).sort()).toEqual(['Car loan', 'Visa']));
  });
  it('editing opens with the saved values', async () => {
    mount(<MyDebtsPage />, [visa]);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Visa' }));
    const dlg = await screen.findByRole('dialog');
    expect((within(dlg).getByLabelText('How much you owe') as HTMLInputElement).value).toBe('4000');
    expect((within(dlg).getByLabelText('Name') as HTMLInputElement).value).toBe('Visa');
  });
});

describe('Payoff plan', () => {
  it('asks to add debts first when there are none', () => {
    mount(<PayoffPage />);
    expect(screen.getByRole('link', { name: 'Add what you owe' }).getAttribute('href')).toBe('#/debts');
  });
  it('recommends avalanche, shows debt-free time, three ways, order, and the $100 what-if', () => {
    mount(<PayoffPage />, [visa, loan]);
    expect(screen.getByText(/Our pick for you:/).textContent).toMatch(/Avalanche/);
    expect(screen.getByText('You could be debt-free in')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Avalanche' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Snowball' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Minimums' })).toBeTruthy();
    expect(screen.getByText(/Order you’ll pay them off/)).toBeTruthy();
    expect(screen.getByText(/What if I pay \$100 more\?/)).toBeTruthy();
    expect(screen.getByText(/Your total each month:/).textContent).toMatch(/\$350/);
  });
  it('warns plainly when a smallest payment is below the interest', () => {
    mount(<PayoffPage />, [{ ...visa, balance: 10000, aprPct: 24, minPayment: 150 }]);
    expect(screen.getAllByRole('alert')[0].textContent).toMatch(/doesn’t cover the \$200\.00 of interest/);
  });
  it('switching to Snowball keeps working', () => {
    mount(<PayoffPage />, [visa, loan]);
    fireEvent.click(screen.getByRole('radio', { name: 'Snowball' }));
    expect(screen.getByText(/Smallest balance first/)).toBeTruthy();
  });
});

describe('Loan calculator', () => {
  it('home: $375,000 with $75,000 down at 7.15% for 30 years is $2,026.22 a month', () => {
    mount(<LoansPage />);
    expect(screen.getByText('Your payment')).toBeTruthy();
    expect(screen.getAllByText(/\$2,026\.22/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Add this to My debts/)).toBeTruthy();
  });
  it('under 20% down mentions PMI; car tab shows the payment', () => {
    mount(<LoansPage />);
    fireEvent.change(screen.getByLabelText('Down payment'), { target: { value: '20000' } });
    expect(screen.getByText(/under 20%, so we add an estimate for PMI/)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Car' }));
    expect(screen.getByLabelText('Car price')).toBeTruthy();
  });
  it('card tab: not enough payment is explained', () => {
    mount(<LoansPage />);
    fireEvent.click(screen.getByRole('radio', { name: 'Card' }));
    fireEvent.change(screen.getByLabelText('You pay each month'), { target: { value: '50' } });
    expect(screen.getByRole('alert').textContent).toMatch(/not enough/);
  });
  it('"Add this to My debts" saves the loan', async () => {
    const { store } = mount(<LoansPage />);
    fireEvent.click(screen.getByRole('button', { name: /Add this to My debts/ }));
    await waitFor(() => expect(store.getState().debts).toHaveLength(1));
    expect(store.getState().debts![0]).toMatchObject({ type: 'home', balance: 300000, minPayment: 2026.22, termMonths: 360 });
  });
  it('compare toggle shows two payments', () => {
    mount(<LoansPage />);
    fireEvent.click(screen.getByRole('switch'));
    expect(screen.getByText(/Your payment · 30 years/)).toBeTruthy();
    expect(screen.getByText(/Your payment · 15 years/)).toBeTruthy();
  });
});

describe('Learn', () => {
  it('lists the topics', () => {
    mount(<LearnPage />, [], '/learn');
    expect(screen.getAllByRole('link').length).toBeGreaterThanOrEqual(13);
  });
  it('a topic has an example that changes when you move it, and the disclaimer', () => {
    mount(<LearnPage />, [], '/learn/minimum-payment-trap');
    expect(screen.getByRole('heading', { name: 'The minimum payment trap' })).toBeTruthy();
    const before = screen.getByLabelText('Try it').textContent;
    fireEvent.change(screen.getAllByRole('slider')[2], { target: { value: 200 } });
    expect(screen.getByLabelText('Try it').textContent).not.toBe(before);
    expect(screen.getByText('This is general information, not financial advice.')).toBeTruthy();
  });
});

describe('Home card', () => {
  it('shows nothing without debts', () => { const { container } = mount(<DebtHomeCard />); expect(container.textContent).toBe(''); });
  it('shows "Debt-free in …" with a link to the plan', () => {
    mount(<DebtHomeCard />, [visa, loan]);
    expect(screen.getByText(/Debt-free in \d+ yrs?/)).toBeTruthy();
    expect(screen.getByRole('link').getAttribute('href')).toBe('#/payoff');
  });
});
