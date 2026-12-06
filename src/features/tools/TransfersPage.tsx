import { useState } from 'react';
import { useData } from '../../lib/data';
import { usePageTitle } from '../../lib/usePageTitle';
import { EmptyState, ToolHeader, useToolCtx } from './shared';

export default function TransfersPage() {
  usePageTitle('Transfer partners');
  const { currencies } = useData();
  const { owned, wallet } = useToolCtx();
  const [type, setType] = useState<'all' | 'airline' | 'hotel'>('all');
  const [scope, setScope] = useState<'wallet' | 'all'>('wallet');
  const mine = new Set([...owned.map(c => c.currencyId), ...Object.keys(wallet.balances)]);
  const list = currencies.filter(c => c.partners.length && (scope === 'all' || mine.has(c.id)));
  // where can my points go: partner -> currencies
  const byPartner = new Map<string, { type: string; via: string[] }>();
  for (const c of list) for (const p of c.partners) {
    if (type !== 'all' && p.type !== type) continue;
    const e = byPartner.get(p.name) ?? { type: p.type, via: [] }; e.via.push(`${c.name} (${p.ratio})`); byPartner.set(p.name, e);
  }
  return (
    <div className="stack">
      <ToolHeader title="Transfer partners" intro="Which airline and hotel programs your points can move to, at what ratio, and tips for getting more value." />
      <div className="panel row" role="group" aria-label="Filters">
        <div className="chips">{(['all', 'airline', 'hotel'] as const).map(t => <button key={t} className="chip" aria-pressed={type === t} onClick={() => setType(t)}>{t === 'all' ? 'All partners' : t === 'airline' ? 'Airlines' : 'Hotels'}</button>)}</div>
        <div className="tabs" role="group" aria-label="Scope"><button aria-pressed={scope === 'wallet'} onClick={() => setScope('wallet')}>My wallet</button><button aria-pressed={scope === 'all'} onClick={() => setScope('all')}>All currencies</button></div>
      </div>
      {!list.length ? (scope === 'wallet' ? <EmptyState to="/cards" cta="Add your cards">None of your wallet&apos;s currencies have transfer partners (or your wallet is empty). Add points cards, or switch to All currencies.</EmptyState> : <p>No data.</p>) : (
        <>
          <section className="panel" aria-labelledby="where-h"><h2 id="where-h">Where can my points go?</h2>
            <ul className="list">{[...byPartner.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([n, e]) => <li key={n}><strong>{n}</strong> <span className="badge">{e.type}</span> <span className="small muted">from {e.via.join(', ')}</span></li>)}</ul>
          </section>
          {list.map(c => {
            const ps = c.partners.filter(p => type === 'all' || p.type === type);
            return (
              <section key={c.id} className="panel stack" aria-labelledby={`t-${c.id}`}>
                <h2 id={`t-${c.id}`}>{c.name} <span className="muted small">{c.issuer}</span></h2>
                <div className="tablewrap"><table><thead><tr><th>Partner</th><th>Type</th><th>Ratio</th><th>Notes</th></tr></thead>
                  <tbody>{ps.map(p => <tr key={p.name}><td>{p.name}</td><td>{p.type}</td><td className="nowrap">{p.ratio}</td><td className="small muted">{p.note}</td></tr>)}</tbody></table></div>
                {c.redemptionTips.length > 0 && <div><h3>Redemption tips</h3><ul>{c.redemptionTips.map(t => <li key={t}>{t}</li>)}</ul></div>}
              </section>
            );
          })}
          <p className="small muted">Transfers are usually irreversible and partner lists and ratios change. Verify with the program before transferring.</p>
        </>
      )}
    </div>
  );
}
