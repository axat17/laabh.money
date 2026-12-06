import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RankList } from '../components/RankList';
import { useData } from '../lib/data';
import { compareRates, rateFor, type ValuationCtx } from '../lib/earn';
import type { Merchant } from '../lib/schema';
import { searchMerchants } from '../lib/search';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { usePageTitle } from '../lib/usePageTitle';

export default function MerchantsPage() {
  usePageTitle('Merchant lookup');
  const { cards, merchants, currencies, categoryById } = useData();
  const { wallet } = useWallet();
  const today = useToday();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Merchant | null>(null);
  const s = wallet.settings;
  const ctx: ValuationCtx = { currencies, valuation: s.valuation, cppOverrides: s.cppOverrides, mode: s.rankMode };
  const results = useMemo(() => searchMerchants(merchants, q).slice(0, 8), [merchants, q]);
  const rows = useMemo(() => {
    if (!picked) return [];
    const owned = cards.filter(c => wallet.cardIds.includes(c.id));
    return owned.map(c => {
      const ov = picked.overrides.find(o => o.cardId === c.id);
      return { r: rateFor(c, ov?.category ?? picked.category, today, ctx), ov };
    }).sort((a, b) => compareRates(a.r, b.r, ctx.mode)).map(x => ({ ...x.r, _ov: x.ov }));
  }, [picked, cards, wallet.cardIds, today, s.valuation, s.cppOverrides, s.rankMode, currencies]); // eslint-disable-line react-hooks/exhaustive-deps
  const cat = picked && categoryById(picked.category);
  return (
    <div className="stack">
      <h1>Merchant lookup</h1>
      <p className="muted">Where you swipe isn’t always how the card codes it. Search a store to see its category and which of your cards fits best.</p>
      <div className="panel stack">
        <div><label htmlFor="mq" className="small muted">Search a store or service</label><br />
          <input id="mq" type="search" style={{ width: '100%' }} value={q} onChange={e => { setQ(e.target.value); setPicked(null); }} placeholder="e.g. Whole Foods, Costco, Amazon" aria-controls="mres" autoComplete="off" /></div>
        {q.trim() && !picked && (
          <ul id="mres" className="list" aria-label="Matching merchants">
            {results.length === 0 && <li className="muted">No match. Try the category view on <Link to="/best">Best card</Link>.</li>}
            {results.map(m => <li key={m.name}><button type="button" className="btn secondary sm" onClick={() => { setPicked(m); setQ(m.name); }}>{m.name}</button> <span className="small muted">{categoryById(m.category)?.label ?? m.category}</span></li>)}
          </ul>
        )}
        {!q && <div className="chips">{merchants.slice(0, 10).map(m => <button key={m.name} type="button" className="chip" aria-pressed={false} onClick={() => { setPicked(m); setQ(m.name); }}>{m.name}</button>)}</div>}
      </div>
      {picked && (
        <section className="panel stack" aria-labelledby="mh" aria-live="polite">
          <h2 id="mh">{picked.name}</h2>
          <div><span className="badge">{cat ? `${cat.icon} ${cat.label}` : picked.category}</span></div>
          {picked.note && <p className="notice small"><strong>Heads up:</strong> {picked.note}</p>}
          {rows.length === 0 ? <p className="muted">Add cards to your <Link to="/wallet">wallet</Link> to see which one to use here.</p>
            : <RankList rows={rows} extraNote={r => { const ov = (r as typeof rows[number])._ov; return ov ? `This card treats ${picked.name} as ${categoryById(ov.category)?.label ?? ov.category}${ov.note ? `: ${ov.note}` : ''}` : undefined; }} />}
          <p className="small muted">Merchant coding can vary by terminal, payment method and issuer. Treat this as a guide, not a guarantee.</p>
        </section>
      )}
    </div>
  );
}
