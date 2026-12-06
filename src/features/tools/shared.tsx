import { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../../lib/data';
import { useWallet } from '../../lib/useWallet';
import { cppFor, type ValuationCtx } from '../../lib/earn';
import type { Card } from '../../lib/schema';
import { buildIcs, type IcsEvent } from '../../lib/ics';
import { downloadText } from '../../lib/format';

export function useToolCtx() {
  const { cards, currencies } = useData();
  const { wallet, actions } = useWallet();
  const s = wallet.settings;
  const ctx = useMemo<ValuationCtx>(() => ({ currencies, valuation: s.valuation, cppOverrides: s.cppOverrides, mode: s.rankMode }), [currencies, s.valuation, s.cppOverrides, s.rankMode]);
  const owned = useMemo(() => wallet.cardIds.map(id => cards.find(c => c.id === id)).filter((c): c is Card => !!c), [cards, wallet.cardIds]);
  const cpp = (c: Card) => cppFor(c, ctx);
  return { cards, wallet, actions, ctx, owned, cpp, pct: s.creditUsagePct };
}

export const hasSpend = (p: Record<string, number>) => Object.values(p).some(v => v > 0);

export function EmptyState({ children, to, cta }: { children: React.ReactNode; to: string; cta: string }) {
  return <div className="notice" role="status"><p>{children}</p><Link className="btn" to={to}>{cta}</Link></div>;
}
export const NoCards = () => <EmptyState to="/cards" cta="Add your cards">Add the cards you own to your wallet first. This tool works from your wallet.</EmptyState>;
export const NoSpend = () => <EmptyState to="/planner" cta="Set up your spending">Enter your monthly spending in the Spend planner first (presets available) so we can value cards for you.</EmptyState>;

export function ToolHeader({ title, intro }: { title: string; intro: string }) {
  return <header><h1>{title}</h1><p className="muted">{intro}</p></header>;
}

export function IcsButton({ events, name, file, label = 'Download reminders (.ics)' }: { events: IcsEvent[]; name: string; file: string; label?: string }) {
  const { wallet } = useWallet();
  return <button className="btn secondary" disabled={!events.length} onClick={() => downloadText(file, buildIcs(events, { leadDays: wallet.settings.leadDays, now: new Date(), calName: name }), 'text/calendar')}>{label}</button>;
}

/** Tiny persisted UI state (non-wallet) for inputs the wallet schema has no slot for. */
export function useLocal<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => { try { const t = localStorage.getItem(key); return t ? (JSON.parse(t) as T) : init; } catch { return init; } });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ } }, [key, v]);
  return [v, setV];
}
export const num = (s: string) => { const n = parseFloat(s); return Number.isFinite(n) && n >= 0 ? n : 0; };
export const catLabel = (cats: { id: string; label: string }[], id: string) => cats.find(c => c.id === id)?.label ?? id;
export const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const qStart = (year: number, q: number) => `${year}-${String((q - 1) * 3 + 1).padStart(2, '0')}-01`;
export const qEnd = (year: number, q: number) => { const m = q * 3; return `${year}-${String(m).padStart(2, '0')}-${lastDay(year, m)}`; };
