import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useToday } from '../../lib/useToday';
import { usePageTitle } from '../../lib/usePageTitle';
import { TRIP_MODES, rankForTrip } from '../../lib/tools/planner';
import { NoCards, ToolHeader, useToolCtx } from './shared';

export default function TripPage() {
  usePageTitle('Trip and purchase planner');
  const { owned, ctx, cards } = useToolCtx();
  const today = useToday();
  const [id, setId] = useState(TRIP_MODES[0].id);
  const mode = TRIP_MODES.find(m => m.id === id)!;
  const picks = rankForTrip(owned, mode, today, ctx);
  const better = rankForTrip(cards.filter(c => c.status === 'open' && !owned.some(o => o.id === c.id)), mode, today, ctx)[0];
  return (
    <div className="stack">
      <ToolHeader title="Which card for this?" intro="Choose what you are about to buy and see the best card in your wallet, with caveats." />
      <div className="chips" role="group" aria-label="Purchase type">{TRIP_MODES.map(m => <button key={m.id} className="chip" aria-pressed={m.id === id} onClick={() => setId(m.id)}>{m.label}</button>)}</div>
      <p className="muted">{mode.blurb}</p>
      {!owned.length ? <NoCards /> : !picks.length ? <div className="notice" role="status">None of your cards have a 0% foreign transaction fee. Cards without one are common among travel cards; see <Link to="/add-next">Which card next?</Link>.</div> : (
        <ol className="list panel" aria-label="Best cards for this purchase">
          {picks.slice(0, 4).map((p, i) => (
            <li key={p.card.id} className={i === 0 ? 'rank-1 panel' : ''}>
              <h2 className="h3like">{i === 0 && <span className="badge good">Best</span>} <Link to={`/card/${p.card.id}`}>{p.card.name}</Link> <span className="muted small">{p.rate.multiplier}x ≈ {p.centsPerDollar.toFixed(1).replace(/\.0$/, '')}¢ per $1</span></h2>
              <p className="small">{p.rate.reason}</p>
              {p.caveats.length > 0 && <ul className="small muted">{[...new Set(p.caveats)].map(c => <li key={c}>{c}</li>)}</ul>}
            </li>
          ))}
        </ol>
      )}
      {better && picks[0] && better.centsPerDollar > picks[0].centsPerDollar && <p className="small muted">For reference only: {better.card.name} would earn more here (≈ {better.centsPerDollar.toFixed(1).replace(/\.0$/, '')}¢ per $1) but is not in your wallet.</p>}
    </div>
  );
}
