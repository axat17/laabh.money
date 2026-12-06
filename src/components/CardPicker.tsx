import { useId, useMemo, useRef, useState } from 'react';
import { useData } from '../lib/data';
import { searchCards } from '../lib/search';
import { useWallet } from '../lib/useWallet';
import { CardArt } from './CardArt';
import { usd } from '../lib/format';

/** Search-as-you-type combobox (ARIA 1.2 pattern) that adds the chosen card to the wallet. */
export function CardPicker({ onPick, label = 'Add a card to your wallet' }: { onPick?: (id: string) => void; label?: string }) {
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [msg, setMsg] = useState('');
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const results = useMemo(() => searchCards(cards.filter(c => !wallet.cardIds.includes(c.id)), q).slice(0, 8), [cards, q, wallet.cardIds]);
  const show = open && q.trim().length > 0;
  const pick = (cid: string) => {
    const c = cards.find(x => x.id === cid)!;
    actions.addCard(cid); onPick?.(cid);
    setMsg(`${c.name} added to your wallet.`); setQ(''); setOpen(false); setActive(0); input.current?.focus();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(a => Math.min(a + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && show && results[active]) { e.preventDefault(); pick(results[active].id); }
    else if (e.key === 'Escape') setOpen(false);
  };
  return (
    <div className="combo">
      <label htmlFor={id + '-in'} className="small muted">{label}</label>
      <input ref={input} id={id + '-in'} type="text" role="combobox" aria-expanded={show} aria-controls={id + '-list'} aria-autocomplete="list"
        aria-activedescendant={show && results[active] ? `${id}-o${active}` : undefined} autoComplete="off" spellCheck={false}
        placeholder="Type a card or issuer, e.g. “sapphire” or “amex gold”" value={q}
        onChange={e => { setQ(e.target.value); setOpen(true); setActive(0); }} onKeyDown={onKey} onBlur={() => setTimeout(() => setOpen(false), 150)} onFocus={() => setOpen(true)} />
      {show && (
        <ul id={id + '-list'} role="listbox" aria-label="Matching cards">
          {results.length === 0 && <li role="presentation" className="muted">No matching card. Try the issuer or card name.</li>}
          {results.map((c, i) => (
            <li key={c.id} id={`${id}-o${i}`} role="option" aria-selected={i === active} onMouseDown={e => { e.preventDefault(); pick(c.id); }} onMouseEnter={() => setActive(i)}>
              <CardArt card={c} small />
              <span className="grow"><strong>{c.name}</strong><br /><span className="small muted">{c.issuer} · {c.annualFeeUsd ? `${usd(c.annualFeeUsd)}/yr` : 'No annual fee'}</span></span>
              <span className="badge">Add</span>
            </li>
          ))}
        </ul>
      )}
      <div role="status" aria-live="polite" className="small muted" style={{ minHeight: '1.3em' }}>{msg}</div>
    </div>
  );
}
