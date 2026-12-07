import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Combobox } from './Combobox';
import { CommandPalette, rankPalette, type PaletteItem } from './CommandPalette';
import { Menu } from './Menu';
import { Sheet } from './Sheet';
import { ToastProvider, useToast } from './Toast';

afterEach(cleanup);
const key = (k: string, opts = {}) => fireEvent.keyDown(document.activeElement ?? document.body, { key: k, ...opts });

describe('Sheet', () => {
  function Demo({ onClose = () => {} }) {
    const [open, setOpen] = useState(false);
    return <>
      <button onClick={() => setOpen(true)}>Open</button>
      <Sheet open={open} onClose={() => { setOpen(false); onClose(); }} title="Remove card?" footer={<><button>Yes</button><button>No</button></>}><p>Body</p></Sheet>
    </>;
  }
  it('is a labelled modal dialog that takes focus and keeps Tab inside', () => {
    render(<Demo />);
    const opener = screen.getByText('Open');
    opener.focus(); fireEvent.click(opener);
    const dlg = screen.getByRole('dialog', { name: 'Remove card?' });
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    expect(dlg.contains(document.activeElement)).toBe(true);
    for (let i = 0; i < 6; i++) { key('Tab'); expect(dlg.contains(document.activeElement)).toBe(true); }
    key('Tab', { shiftKey: true }); expect(dlg.contains(document.activeElement)).toBe(true);
  });
  it('closes on Escape and gives focus back', () => {
    const onClose = vi.fn();
    render(<Demo onClose={onClose} />);
    const opener = screen.getByText('Open');
    opener.focus(); fireEvent.click(opener);
    key('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
  it('closes from the close button', () => {
    render(<Demo />);
    fireEvent.click(screen.getByText('Open'));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('Menu', () => {
  it('opens, moves with arrows, runs an item and returns focus', () => {
    const remove = vi.fn();
    render(<MemoryRouter><Menu label="More options for Amex Gold" items={[{ label: 'See details' }, { label: 'Remove', tone: 'danger', onSelect: remove }]} /></MemoryRouter>);
    const trigger = screen.getByRole('button', { name: 'More options for Amex Gold' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    trigger.focus(); fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const items = screen.getAllByRole('menuitem');
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(items[0], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(items[1], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[0]);
    fireEvent.click(items[1]);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
  it('Escape closes without choosing', () => {
    const remove = vi.fn();
    render(<MemoryRouter><Menu label="Options" items={[{ label: 'Remove', onSelect: remove }]} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Options' }));
    fireEvent.keyDown(screen.getByRole('menuitem'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(remove).not.toHaveBeenCalled();
  });
  it('a "to" item navigates', () => {
    render(<MemoryRouter><Routes><Route path="/" element={<Menu label="Options" items={[{ label: 'See details', to: '/card/x' }]} />} /><Route path="/card/x" element={<p>Card page</p>} /></Routes></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Options' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'See details' }));
    expect(screen.getByText('Card page')).toBeTruthy();
  });
});

describe('Toast', () => {
  function Fire({ n = 1, undo = () => {} }) {
    const toast = useToast();
    return <button onClick={() => { for (let i = 0; i < n; i++) toast({ text: `Removed card ${i + 1}`, action: { label: 'Undo', onClick: undo } }); }}>Go</button>;
  }
  it('shows a message with Undo in a polite live region; Undo runs and closes it', () => {
    const undo = vi.fn();
    render(<MemoryRouter><ToastProvider><Fire undo={undo} /></ToastProvider></MemoryRouter>);
    fireEvent.click(screen.getByText('Go'));
    expect(screen.getByRole('status').textContent).toContain('Removed card 1');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(undo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Removed card 1')).toBeNull();
  });
  it('stacks at most 3 and goes away on its own', () => {
    vi.useFakeTimers();
    render(<MemoryRouter><ToastProvider><Fire n={5} /></ToastProvider></MemoryRouter>);
    fireEvent.click(screen.getByText('Go'));
    expect(document.querySelectorAll('.toast')).toHaveLength(3);
    expect(screen.queryByText('Removed card 1')).toBeNull();
    act(() => { vi.advanceTimersByTime(6100); });
    expect(document.querySelectorAll('.toast')).toHaveLength(0);
    vi.useRealTimers();
  });
  it('the close button dismisses', () => {
    render(<MemoryRouter><ToastProvider><Fire /></ToastProvider></MemoryRouter>);
    fireEvent.click(screen.getByText('Go'));
    fireEvent.click(screen.getByRole('button', { name: 'Close message' }));
    expect(document.querySelectorAll('.toast')).toHaveLength(0);
  });
});

const ITEMS: PaletteItem[] = [
  { id: 'p1', group: 'Pages', label: 'Free money', to: '/free-money' },
  { id: 'p2', group: 'Pages', label: 'Which card?', to: '/which-card' },
  { id: 'c1', group: 'What are you buying?', label: 'Groceries', to: '/which-card/groceries' },
  { id: 'a1', group: 'All cards', label: 'Amex Gold', to: '/card/amex-gold', keywords: 'American Express Gold Card' },
  { id: 'a2', group: 'All cards', label: 'Sapphire Preferred', to: '/card/csp' },
];
describe('CommandPalette', () => {
  it('ranks by query and groups pages first', () => {
    expect(rankPalette(ITEMS, 'gold').map(i => i.id)).toEqual(['a1']);
    expect(rankPalette(ITEMS, '').every(i => i.group === 'Pages')).toBe(true);
  });
  it('filters as you type; arrows + Enter choose; then it closes', () => {
    const onSelect = vi.fn(), onClose = vi.fn();
    render(<CommandPalette open onClose={onClose} items={ITEMS} onSelect={onSelect} />);
    const input = screen.getByRole('combobox', { name: /Search cards/ });
    expect(document.activeElement).toBe(input);
    fireEvent.change(input, { target: { value: 'gro' } });
    expect(screen.getAllByRole('option').map(o => o.textContent)).toEqual(['Groceries']);
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[1].id);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith(ITEMS[1]);
    expect(onClose).toHaveBeenCalled();
  });
  it('Escape closes; shows a friendly line when nothing matches', () => {
    const onClose = vi.fn();
    render(<CommandPalette open onClose={onClose} items={ITEMS} onSelect={() => {}} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'zzzzqq' } });
    expect(screen.getByText(/Nothing found/)).toBeTruthy();
    key('Escape');
    expect(onClose).toHaveBeenCalled();
  });
  it('renders nothing when closed', () => {
    render(<CommandPalette open={false} onClose={() => {}} items={ITEMS} onSelect={() => {}} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('Combobox', () => {
  const fruits = ['Apple', 'Apricot', 'Banana'];
  it('lists matches, Enter picks the highlighted one, Escape clears', () => {
    const onSelect = vi.fn();
    render(<Combobox<string> label="Fruit" listLabel="Matching fruit" search={q => fruits.filter(f => f.toLowerCase().startsWith(q.toLowerCase()))} getKey={f => f} renderOption={f => f} onSelect={onSelect} isSelected={f => f === 'Apricot'} />);
    const input = screen.getByRole('combobox', { name: 'Fruit' });
    expect(input.getAttribute('aria-expanded')).toBe('false');
    fireEvent.change(input, { target: { value: 'ap' } });
    expect(input.getAttribute('aria-expanded')).toBe('true');
    const opts = screen.getAllByRole('option');
    expect(opts.map(o => o.textContent)).toEqual(['Apple', 'Apricot']);
    expect(opts[1].getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith('Apricot', 'keyboard');
    fireEvent.click(opts[0]);
    expect(onSelect).toHaveBeenCalledWith('Apple', 'pointer');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect((input as HTMLInputElement).value).toBe('');
  });
  it('shows recent picks when focused and empty', () => {
    render(<Combobox<string> label="Fruit" listLabel="Matching fruit" search={() => []} getKey={f => f} renderOption={f => f} onSelect={() => {}} recent={['Banana']} recentLabel="Recent" />);
    fireEvent.focus(screen.getByRole('combobox'));
    expect(screen.getByRole('listbox', { name: 'Recent' }).textContent).toContain('Banana');
  });
});
