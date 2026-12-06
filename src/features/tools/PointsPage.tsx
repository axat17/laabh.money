import { Link } from 'react-router-dom';
import { PageIntro, NoCardsYet } from '../../components/ui';
import { useData } from '../../lib/data';
import { shortName } from '../../lib/plain';
import { portfolioRows } from '../../lib/tools/planner';
import { pointsName, pointsToDollars } from '../../lib/tools/words';
import { dollars, Stepper, useToolCtx } from './shared';

export default function PointsPage() {
  const { currencies } = useData();
  const { owned, wallet, actions } = useToolCtx();
  const ids = new Set([...owned.map(c => c.currencyId), ...Object.keys(wallet.balances)]);
  const shown = currencies.filter(c => ids.has(c.id) && c.type !== 'cashback');
  const rows = portfolioRows(shown, wallet.balances, wallet.settings.cppOverrides);
  const tot = rows.reduce((a, r) => ({ low: a.low + r.low, mid: a.mid + r.mid, high: a.high + r.high }), { low: 0, mid: 0, high: 0 });
  const value = (id: string) => wallet.settings.cppOverrides[id] ?? currencies.find(c => c.id === id)!.cppDefault;
  return (
    <div className="stack">
      <PageIntro emoji="💰" title="What are my points worth?" what="Type how many points or miles you have. We’ll show about how much money that is." />
      {!owned.length && !shown.length ? <NoCardsYet why="Add your cards first. Then type your points here." />
        : !shown.length ? (
          <div className="note good stack-sm" role="status">
            <p style={{ margin: 0 }}>Your cards give cash back, so your rewards are already in dollars. 🎉 Nothing to work out here.</p>
            <div><Link className="btn secondary" to="/which-card">🛒 Which card should I use?</Link></div>
          </div>
        ) : <>
          <section className="panel stack-sm tool-result" aria-live="polite">
            <p className="tool-big" style={{ margin: 0 }}>Your points are worth about <span className="money" data-testid="pts-mid">{dollars(tot.mid)}</span>.</p>
            <p className="muted" style={{ margin: 0 }}>{tot.mid > 0 ? `It could be ${dollars(tot.low)} to ${dollars(tot.high)}, depending on how you use them.` : 'Type how many you have below — you can find it in your bank’s app.'}</p>
          </section>
          {shown.map(c => {
            const from = owned.filter(o => o.currencyId === c.id);
            const bal = wallet.balances[c.id] ?? 0;
            return (
              <section key={c.id} className="panel stack-sm" aria-labelledby={`p-${c.id}`}>
                <h2 id={`p-${c.id}`} style={{ margin: 0 }}>{pointsName(c)}</h2>
                {from.length > 0 && <p className="small muted" style={{ margin: 0 }}>From your {from.map(shortName).join(', ')}</p>}
                <Stepper label={`How many ${pointsName(c)} do you have?`} value={bal} prefix="" step={1000} onChange={v => actions.setBalance(c.id, v || null)} />
                <p style={{ margin: 0 }}>That’s about <span className="money">{dollars(pointsToDollars(bal, value(c.id)))}</span>.</p>
              </section>
            );
          })}
          {shown.some(c => c.partners.length) && <div><Link className="btn big" to="/transfers">🗺️ Turn points into flights & hotels →</Link></div>}
          <details className="more-info"><summary>How we count</summary><div className="more-body stack-sm">
            {shown.map(c => <p key={c.id}>{pointsName(c)} (the bank calls them “{c.name}”): we count 1,000 as about {dollars(pointsToDollars(1000, value(c.id)))}. Used well for travel, 1,000 can be worth up to {dollars(pointsToDollars(1000, c.cppHigh))}.</p>)}
            <p style={{ margin: 0 }}>Points can disappear if you close the card, so use them first. Airline and hotel points can run out if you don’t use them for a long time.</p>
          </div></details>
        </>}
    </div>
  );
}
