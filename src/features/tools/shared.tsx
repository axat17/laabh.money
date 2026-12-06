import { useEffect, useId, useMemo, useState } from 'react';
import { CardArt } from '../../components/CardArt';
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

/** Everything a tools page usually needs. Ranking is always by dollar value. */
export function useToolCtx() {
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const ctx = useValuationCtx();
  const owned = useOwnedCards();
  const cpp = (c: Card) => cppFor(c, ctx);
  return { cards, wallet, actions, ctx, owned, cpp, pct: wallet.settings.creditUsagePct };
}

/** Big − [ $ 300 ] + control. Typing works too. */
export function Stepper({ label, name: nameProp, value, onChange, step = 25, prefix = '$', suffix, big = false }: {
  label: React.ReactNode; name?: string; value: number; onChange: (v: number) => void; step?: number; prefix?: string; suffix?: string; big?: boolean;
}) {
  const id = useId();
  const [text, setText] = useState(String(value || 0));
  useEffect(() => { setText(t => (parseAmount(t) === value ? t : String(value || 0))); }, [value]);
  const name = nameProp ?? (typeof label === 'string' ? label : 'this');
  return (
    <div className={`stepper${big ? ' big' : ''}`}>
      <label htmlFor={id} className="stepper-label">{label}</label>
      <div className="stepper-ctl">
        <button type="button" className="step-btn" aria-label={`Less for ${name}`} onClick={() => onChange(stepValue(value, -step))}>−</button>
        <span className="step-input">
          {prefix && <span aria-hidden="true">{prefix}</span>}
          <input id={id} type="text" inputMode="numeric" value={text} aria-describedby={suffix ? `${id}-s` : undefined}
            onChange={e => { setText(e.target.value); onChange(parseAmount(e.target.value)); }}
            onFocus={e => e.target.select()} onBlur={() => setText(String(value || 0))} />
        </span>
        <button type="button" className="step-btn" aria-label={`More for ${name}`} onClick={() => onChange(stepValue(value, step))}>+</button>
        {suffix && <span id={`${id}-s`} className="step-suffix">{suffix}</span>}
      </div>
    </div>
  );
}

/** "📅 Add reminders to my calendar" (downloads a calendar file). */
export function CalendarButton({ events, name, file, primary = true }: { events: IcsEvent[]; name: string; file: string; primary?: boolean }) {
  const { wallet } = useWallet();
  if (!events.length) return null;
  return (
    <div className="stack-sm">
      <button type="button" className={`btn big${primary ? '' : ' secondary'}`}
        onClick={() => downloadText(file, buildIcs(events, { leadDays: wallet.settings.leadDays, now: new Date(), calName: name }), 'text/calendar')}>
        📅 Add reminders to my calendar
      </button>
      <p className="small muted" style={{ margin: 0 }}>Your phone or computer will remind you before it’s too late.</p>
    </div>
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
    <div className="stack-sm">
      <label className="field-label" htmlFor={id}>{label}</label>
      <input id={id} type="search" className="big-search" placeholder="Type a name, like Amex Gold or Chase" value={q} onChange={e => setQ(e.target.value)} autoComplete="off" />
      <ul className="tool-pick-grid" aria-label={q.trim() ? 'Matching cards' : 'Cards to pick from'}>
        {list.map(c => (
          <li key={c.id}><button type="button" className="pick" onClick={() => { onPick(c); setQ(''); }}>
            <CardArt card={c} /><span className="pick-name">{shortName(c)}</span>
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
