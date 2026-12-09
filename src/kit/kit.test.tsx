import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SearchCombobox } from './SearchCombobox';
import { ToastProvider, useToast, toastBottom } from './toast';
import { windowFor } from './VirtualList';
import { rankPalette, type PaletteItem } from '../app/PaletteHost';

afterEach(cleanup);

describe('toast (antd notification)', () => {
  function Fire({ n = 1, undo = () => {} }) {
    const toast = useToast();
    return <button onClick={() => { for (let i = 0; i < n; i++) toast({ text: `Removed card ${i + 1}`, action: { label: 'Undo', onClick: undo } }); }}>Go</button>;
  }
  it('shows the message in a status region; Undo runs the action', async () => {
    const undo = vi.fn();
    render(<MemoryRouter><ToastProvider><Fire undo={undo} /></ToastProvider></MemoryRouter>);
    fireEvent.click(screen.getByText('Go'));
    expect(await screen.findByText('Removed card 1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(undo).toHaveBeenCalledTimes(1);
  });
  it('sits above the tab bar on phones and tablets', () => {
    expect(toastBottom(390)).toBeGreaterThan(68);
    expect(toastBottom(1280)).toBeLessThan(68);
  });
});

describe('VirtualList window', () => {
  it('renders only the visible rows plus overscan', () => {
    const w = windowFor(1000, 50, 300, 5000, 2);
    expect(w).toEqual({ first: 98, last: 108, total: 50000 });
  });
});

describe('SearchCombobox', () => {
  const ITEMS = ['Amex Gold', 'Amex Platinum', 'Chase Sapphire Reserve', 'Citi Double Cash'];
  const setup = (onSelect = vi.fn()) => {
    render(<SearchCombobox<string> label="Find a card" listLabel="Matching cards" search={q => ITEMS.filter(i => i.toLowerCase().includes(q.toLowerCase()))}
      getKey={s => s} getText={s => s} renderOption={s => <span>{s}</span>} onSelect={onSelect} debounceMs={100} />);
    return { input: screen.getByRole('combobox', { name: 'Find a card' }) as HTMLInputElement, onSelect };
  };
  it('lists matches in a labelled listbox with options', () => {
    vi.useFakeTimers();
    const { input } = setup();
    fireEvent.change(input, { target: { value: 'amex' } });
    act(() => { vi.advanceTimersByTime(150); });
    expect(screen.getByRole('listbox', { name: 'Matching cards' })).toBeTruthy();
    expect(screen.getAllByRole('option').map(o => o.textContent)).toEqual(['Amex Gold', 'Amex Platinum']);
    expect(input.getAttribute('aria-expanded')).toBe('true');
    vi.useRealTimers();
  });
  it('Enter adds the first match even before the search has settled', () => {
    const { input, onSelect } = setup();
    fireEvent.change(input, { target: { value: 'sapph' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith('Chase Sapphire Reserve', 'keyboard');
  });
  it('arrows move the active option', () => {
    vi.useFakeTimers();
    const { input, onSelect } = setup();
    fireEvent.change(input, { target: { value: 'amex' } });
    act(() => { vi.advanceTimersByTime(150); });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenLastCalledWith('Amex Platinum', 'keyboard');
    vi.useRealTimers();
  });
});

describe('command palette ranking', () => {
  const ITEMS: PaletteItem[] = [
    { id: 'p1', group: 'Pages', label: 'Free money', to: '/free-money' },
    { id: 'c1', group: 'What are you buying?', label: 'Groceries', to: '/which-card/groceries' },
    { id: 'a1', group: 'All cards', label: 'Amex Gold', to: '/card/amex-gold', keywords: 'American Express Gold Card' },
  ];
  it('finds by label and keywords', () => {
    expect(rankPalette(ITEMS, 'gold').map(i => i.id)).toContain('a1');
    expect(rankPalette(ITEMS, 'american').map(i => i.id)).toContain('a1');
    expect(rankPalette(ITEMS, 'zzzzq')).toEqual([]);
  });
});
