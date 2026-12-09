import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { BedDouble, CalendarPlus, GraduationCap, Globe, House, Minus, Plane, Plus, Search, ShoppingBag, ShoppingCart, Users, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import { POPULAR_IDS } from '../../components/CardChooser';
import { useOwnedCards, useValuationCtx } from '../../components/ui';
import { useData } from '../../lib/data';
import { cppFor } from '../../lib/earn';
import { downloadText } from '../../lib/format';
import { buildIcs, type IcsEvent } from '../../lib/ics';
import { shortName } from '../../lib/plain';
import type { Card } from '../../lib/schema';
import { searchCards } from '../../lib/search';
import { stepValue, parseAmount } from '../../lib/tools/words';
import { useWallet } from '../../lib/useWallet';
import { Button } from '../../ui/Button';
import { Button as AntButton, Input } from 'antd';
import { CardArt } from '../../ui/CardArt';
import type { Tint } from '../../ui/icons';
import { Surface } from '../../ui/Surface';
import { cx } from '../../ui/cx';

/** Everything a tools page usually needs. Ranking is always by dollar value. */
export function useToolCtx() {
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const ctx = useValuationCtx();
  const owned = useOwnedCards();
  const cpp = (c: Card) => cppFor(c, ctx);
  return { cards, wallet, actions, ctx, owned, cpp, pct: wallet.settings.creditUsagePct };
}

/** Icons for the planner's "Pick a starting point" and the trip picker (data keeps emoji; the UI uses line icons). */
export const PRESET_ICON: Record<string, { icon: LucideIcon; tint: Tint }> = {
  family: { icon: Users, tint: 'indigo' }, student: { icon: GraduationCap, tint: 'violet' }, traveler: { icon: Plane, tint: 'sky' }, remote: { icon: House, tint: 'green' },
};
export const TRIP_ICON: Record<string, { icon: LucideIcon; tint: Tint }> = {
  flights: { icon: Plane, tint: 'sky' }, hotels: { icon: BedDouble, tint: 'violet' }, foreign: { icon: Globe, tint: 'teal' },
  dining: { icon: UtensilsCrossed, tint: 'amber' }, big: { icon: ShoppingBag, tint: 'rose' }, groceries: { icon: ShoppingCart, tint: 'green' },
};

/** The big answer at the top of a tools page. */
export function ToolResult({ children, className, label, ...rest }: { children: ReactNode; className?: string; label?: string; 'aria-labelledby'?: string; 'aria-live'?: 'polite' }) {
  return <Surface tone="hero" padding="lg" className={cx('tool-result', className)} aria-label={label} {...rest}>{children}</Surface>;
}

/** Big − [ $ 300 ] + control. Typing works too. */
export function Stepper({ label, name: nameProp, value, onChange, step = 25, prefix = '$', suffix, big = false, icon }: {
  label: React.ReactNode; name?: string; value: number; onChange: (v: number) => void; step?: number; prefix?: string; suffix?: string; big?: boolean; icon?: ReactNode;
}) {
  const id = useId();
  const [text, setText] = useState(String(value || 0));
  useEffect(() => { setText(t => (parseAmount(t) === value ? t : String(value || 0))); }, [value]);
  const name = nameProp ?? (typeof label === 'string' ? label : 'this');
  return (
    <div className={cx('stepper', big && 'big')}>
      <label htmlFor={id} className="stepper-label">{icon}{label}</label>
      <div className="stepper-ctl">
        <AntButton shape="circle" size="large" className="step-btn" aria-label={`Less for ${name}`} onClick={() => onChange(stepValue(value, -step))} icon={<Minus size={20} aria-hidden="true" />} />
        <span className="step-input">
          {prefix && <span aria-hidden="true" className="step-prefix">{prefix}</span>}
          <Input id={id} size="large" inputMode="numeric" value={text} aria-describedby={suffix ? `${id}-s` : undefined}
            onChange={e => { setText(e.target.value); onChange(parseAmount(e.target.value)); }}
            onFocus={e => e.target.select()} onBlur={() => setText(String(value || 0))} />
        </span>
        <AntButton shape="circle" size="large" className="step-btn" aria-label={`More for ${name}`} onClick={() => onChange(stepValue(value, step))} icon={<Plus size={20} aria-hidden="true" />} />
        {suffix && <span id={`${id}-s`} className="step-suffix">{suffix}</span>}
      </div>
    </div>
  );
}

/** "Add reminders to my calendar" (downloads a calendar file). */
export function CalendarButton({ events, name, file, primary = true }: { events: IcsEvent[]; name: string; file: string; primary?: boolean }) {
  const { wallet } = useWallet();
  if (!events.length) return null;
  return (
    <Surface className="tool-cal" padding="md">
      <div className="tool-cal-row">
        <div className="grow"><p className="tool-cal-title">Get a reminder</p><p className="small muted">Your phone or computer will remind you before it’s too late.</p></div>
        <Button size="lg" variant={primary ? 'primary' : 'secondary'} icon={<CalendarPlus />}
          onClick={() => downloadText(file, buildIcs(events, { leadDays: wallet.settings.leadDays, now: new Date(), calName: name }), 'text/calendar')}>
          Add reminders to my calendar
        </Button>
      </div>
    </Surface>
  );
}

/** Pick a card by its picture: search box + your cards + popular cards. */
export function CardPicker({ label, onPick, exclude = [] }: { label: string; onPick: (c: Card) => void; exclude?: string[] }) {
  const { cards } = useData();
  const owned = useOwnedCards();
  const [q, setQ] = useState('');
  const id = useId();
  const list = useMemo(() => {
    const base = q.trim() ? searchCards(cards, q) : [...owned, ...POPULAR_IDS.map(i => cards.find(c => c.id === i)).filter((c): c is Card => !!c)];
    return [...new Map(base.filter(c => !exclude.includes(c.id)).map(c => [c.id, c])).values()].slice(0, q.trim() ? 6 : 8);
  }, [cards, owned, q, exclude]);
  return (
    <div className="card-picker">
      <label className="pp-field-label" htmlFor={id}>{label}</label>
      <Input id={id} size="large" allowClear prefix={<Search size={18} aria-hidden="true" className="pp-combo-icon" />} placeholder="Like Amex Gold" value={q} onChange={e => setQ(e.target.value)} autoComplete="off" className="card-picker-input" />
      <ul className="pp-art-grid tool-pick-grid" aria-label={q.trim() ? 'Matching cards' : 'Cards to pick from'}>
        {list.map(c => (
          <li key={c.id}><button type="button" className="pp-art-pick" onClick={() => { onPick(c); setQ(''); }}>
            <span className="pp-art-pick-art"><CardArt card={c} /></span><span className="pick-name">{shortName(c)}</span>
          </button></li>
        ))}
        {!list.length && <li className="muted">No card with that name. Try a shorter word, like “Gold”.</li>}
      </ul>
    </div>
  );
}

/** Tiny persisted UI state (not part of My cards) for inputs the saved data has no slot for. */
export function useLocal<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => { try { const t = localStorage.getItem(key); return t ? (JSON.parse(t) as T) : init; } catch { return init; } });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ } }, [key, v]);
  return [v, setV];
}

/** Round dollars for big sentences: "$1,234". */
export const dollars = (n: number) => `$${Math.round(Math.max(0, n)).toLocaleString('en-US')}`;
