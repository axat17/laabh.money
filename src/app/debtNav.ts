// "Debt & loans" nav group. Kept out of nav.ts so its icons stay out of the first download (only More, the menu and the palette use it).
import { Calculator as CalcIcon, GraduationCap, Landmark, TrendingDown } from 'lucide-react';
import type { NavItem } from './nav';

/** "Debt & loans": exactly four entries, shown as their own group under More. Everything is typed in and stays on the device. */
export const DEBT_NAV: NavItem[] = [
  { to: '/debts', label: 'My debts', short: 'My debts', icon: Landmark, desc: 'Type in what you owe. It stays on this device.', match: p => p === '/debts' },
  { to: '/payoff', label: 'Payoff plan', short: 'Payoff plan', icon: TrendingDown, desc: 'The best way to pay off your cards and loans.', match: p => p === '/payoff' },
  { to: '/loans', label: 'Loan calculator', short: 'Loan calculator', icon: CalcIcon, desc: 'Home, car, personal and student loans.', match: p => p === '/loans' },
  { to: '/learn', label: 'Learn', short: 'Learn', icon: GraduationCap, desc: 'Short, plain explainers about interest and debt.', match: p => p === '/learn' || p.startsWith('/learn/') },
];
