import { useMemo, useState } from 'react';
import { CardTile } from '../components/CardTile';
import { useData } from '../lib/data';
import { searchCards } from '../lib/search';
import { usePageTitle } from '../lib/usePageTitle';

type Fee = 'any' | 'none' | 'low' | 'high';
const FEE_LABEL: Record<Fee, string> = { any: 'Any fee', none: 'No annual fee', low: '$1–$150', high: 'Over $150' };
const feeOk = (f: Fee, fee: number) => f === 'any' || (f === 'none' ? fee === 0 : f === 'low' ? fee > 0 && fee <= 150 : fee > 150);

function Chips<T extends string>({ label, options, selected, toggle, fmt = (x: T) => x }: { label: string; options: T[]; selected: T[]; toggle: (o: T) => void; fmt?: (o: T) => string }) {
  return (
    <div role="group" aria-label={label}>
      <div className="small muted">{label}</div>
      <div className="chips">{options.map(o => <button key={o} type="button" className="chip" aria-pressed={selected.includes(o)} onClick={() => toggle(o)}>{fmt(o)}</button>)}</div>
    </div>
  );
}

export default function CardsPage() {
  usePageTitle('Browse cards');
  const { cards } = useData();
  const [q, setQ] = useState('');
  const [issuers, setIssuers] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [fee, setFee] = useState<Fee>('any');
  const tog = (set: React.Dispatch<React.SetStateAction<string[]>>) => (o: string) => set(s => (s.includes(o) ? s.filter(x => x !== o) : [...s, o]));
  const issuerOpts = useMemo(() => [...new Set(cards.map(c => c.issuer))].sort(), [cards]);
  const tagOpts = useMemo(() => {
    const n = new Map<string, number>();
    cards.forEach(c => c.tags.forEach(t => n.set(t, (n.get(t) ?? 0) + 1)));
    return [...n].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([t]) => t).sort();
  }, [cards]);
  const shown = useMemo(() => searchCards(cards, q).filter(c =>
    (!issuers.length || issuers.includes(c.issuer)) && (!types.length || types.includes(c.rewardType)) && feeOk(fee, c.annualFeeUsd) && (!tags.length || tags.every(t => c.tags.includes(t)))), [cards, q, issuers, types, tags, fee]);
  const any = q || issuers.length || types.length || tags.length || fee !== 'any';
  return (
    <div className="stack">
      <h1>Browse cards</h1>
      <div className="panel stack">
        <div><label htmlFor="cq" className="small muted">Search cards, issuers or currencies</label><br />
          <input id="cq" type="search" style={{ width: '100%' }} value={q} onChange={e => setQ(e.target.value)} placeholder="e.g. Chase, travel, cash back" /></div>
        <Chips label="Issuer" options={issuerOpts} selected={issuers} toggle={tog(setIssuers)} />
        <Chips label="Type" options={['cashback', 'points', 'miles']} selected={types} toggle={tog(setTypes)} fmt={t => (t === 'cashback' ? 'Cash back' : t[0].toUpperCase() + t.slice(1))} />
        <div role="group" aria-label="Annual fee"><div className="small muted">Annual fee</div>
          <div className="chips">{(Object.keys(FEE_LABEL) as Fee[]).map(f => <button key={f} type="button" className="chip" aria-pressed={fee === f} onClick={() => setFee(f)}>{FEE_LABEL[f]}</button>)}</div></div>
        {tagOpts.length > 0 && <Chips label="Tags" options={tagOpts} selected={tags} toggle={tog(setTags)} />}
        {any ? <div><button className="btn secondary sm" type="button" onClick={() => { setQ(''); setIssuers([]); setTypes([]); setTags([]); setFee('any'); }}>Clear filters</button></div> : null}
      </div>
      <p role="status" className="muted">{shown.length} of {cards.length} cards</p>
      <div className="grid">{shown.map(c => <CardTile key={c.id} card={c} />)}</div>
    </div>
  );
}
