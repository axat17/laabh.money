import { useData } from '../../lib/data';
import { usd } from '../../lib/format';
import { usePageTitle } from '../../lib/usePageTitle';
import { portfolioRows } from '../../lib/tools/planner';
import { EmptyState, ToolHeader, num, useToolCtx } from './shared';

export default function PointsPage() {
  usePageTitle('Points portfolio');
  const { currencies, currencyById } = useData();
  const { owned, wallet, actions } = useToolCtx();
  const ids = [...new Set([...owned.map(c => c.currencyId), ...Object.keys(wallet.balances)])].filter(id => currencyById(id));
  const shown = currencies.filter(c => ids.includes(c.id));
  const rows = portfolioRows(currencies, wallet.balances, wallet.settings.cppOverrides);
  const tot = rows.reduce((a, r) => ({ low: a.low + r.low, mid: a.mid + r.mid, high: a.high + r.high }), { low: 0, mid: 0, high: 0 });
  return (
    <div className="stack">
      <ToolHeader title="Points portfolio" intro="Enter your point and mile balances to see an estimated dollar range. Values are estimates; what points are worth depends on how you redeem them." />
      {!shown.length ? <EmptyState to="/cards" cta="Add your cards">Add cards to your wallet and their reward currencies will appear here.</EmptyState> : (
        <>
          <div className="stats" aria-live="polite">
            <div className="stat"><div className="n">{usd(tot.low)}</div><div className="l">conservative</div></div>
            <div className="stat hl"><div className="n" data-testid="pts-mid">{usd(tot.mid)}</div><div className="l">default estimate</div></div>
            <div className="stat"><div className="n">{usd(tot.high)}</div><div className="l">optimistic (best transfers)</div></div>
          </div>
          <div className="panel tablewrap">
            <table>
              <caption className="sr-only">Balances by currency</caption>
              <thead><tr><th>Currency</th><th>Balance</th><th className="right">Low</th><th className="right">Default</th><th className="right">High</th></tr></thead>
              <tbody>{shown.map(c => {
                const r = rows.find(x => x.currencyId === c.id); const o = wallet.settings.cppOverrides[c.id];
                return (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong><div className="small muted">{c.cppLow}¢ / {o ? `${o}¢ (yours)` : `${c.cppDefault}¢`} / {c.cppHigh}¢ per point</div></td>
                    <td><input type="number" min={0} step={100} value={wallet.balances[c.id] || ''} placeholder="0" aria-label={`${c.name} balance`} onChange={e => actions.setBalance(c.id, num(e.target.value) || null)} /></td>
                    <td className="right">{usd(r?.low ?? 0)}</td><td className="right">{usd(r?.mid ?? 0)}</td><td className="right">{usd(r?.high ?? 0)}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
          <div className="panel"><h2>Expiry notes</h2>
            <p className="small muted">Programs differ: many bank points do not expire while the account is open and in good standing, but closing a card can forfeit them (transfer or redeem first). Airline and hotel miles can expire after inactivity. Check each program&apos;s current terms; we do not track expiry dates.</p></div>
        </>
      )}
    </div>
  );
}
