import { Link } from 'react-router-dom';
import { CardArt } from '../../components/CardArt';
import { MoneyPer100, NoCardsYet, PageIntro } from '../../components/ui';
import { per100, plainify, shortName } from '../../lib/plain';
import { TRIP_MODES, rankForTrip } from '../../lib/tools/planner';
import { useToday } from '../../lib/useToday';
import { dollars, Stepper, useLocal, useToolCtx } from './shared';

export default function TripPage() {
  const { owned, ctx, cards } = useToolCtx();
  const today = useToday();
  const [id, setId] = useLocal('laabh.trip.mode', TRIP_MODES[0].id);
  const mode = TRIP_MODES.find(m => m.id === id) ?? TRIP_MODES[0];
  const [amounts, setAmounts] = useLocal<Record<string, number>>('laabh.trip.amount', {});
  const amount = amounts[mode.id] ?? mode.amount;
  const picks = rankForTrip(owned, mode, today, ctx);
  const best = picks[0];
  const better = rankForTrip(cards.filter(c => c.status === 'open' && !owned.some(o => o.id === c.id)), mode, today, ctx)[0];
  return (
    <div className="stack">
      <PageIntro emoji="✈️" title="Planning a trip or big purchase?" what="Tap what it’s for. We’ll pick the best card you have, and tell you what to watch out for." />
      {!owned.length ? <NoCardsYet why="Add your cards first so we can pick the best one." /> : <>
        <ul className="cat-grid" aria-label="What is it for?" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {TRIP_MODES.map(m => (
            <li key={m.id} style={{ display: 'grid' }}><button type="button" className="cat-tile" aria-pressed={m.id === mode.id} onClick={() => setId(m.id)}>
              <span className="ct-emoji" aria-hidden="true">{m.emoji}</span>{m.label}
            </button></li>
          ))}
        </ul>
        <p className="muted" style={{ margin: 0 }}>{mode.blurb}</p>
        <Stepper label="About how much will it cost?" value={amount} onChange={v => setAmounts({ ...amounts, [mode.id]: v })} step={100} />
        {!best ? (
          <div className="note stack-sm" role="status">
            <p style={{ margin: 0 }}>All your cards add an extra fee (often about $3 for every $100) when you pay in another country. Paying in cash or with a card that has no extra fee saves that money.</p>
            <div><Link className="btn" to="/add-next">➕ Which card should I get next?</Link></div>
          </div>
        ) : (
          <section className="panel stack tool-result" aria-labelledby="trip-ans">
            <div className="answer">
              <CardArt card={best.card} size="lg" />
              <div>
                <h2 id="trip-ans" className="use">Use your {shortName(best.card)}</h2>
                <p className="back">You get about <MoneyPer100 value={per100(best.rate)} />.</p>
                <p style={{ margin: 0 }}>On {dollars(amount)}, that’s about <span className="money" data-testid="trip-back">{dollars((amount * best.centsPerDollar) / 100)}</span> back.</p>
              </div>
            </div>
            {(best.caveats.length > 0 || mode.big) && <div className="note"><strong>Good to know</strong><ul>
              {best.caveats.map(c => <li key={c}>{c}</li>)}
              {mode.big && <li>{best.protections.length ? `This card may also protect what you buy: ${best.protections.map(plainify).join(', ')}.` : 'We don’t know of any extra protection on this card. Check with your bank.'}</li>}
            </ul></div>}
            {picks.length > 1 && <div><h3>Your other cards</h3><ul className="row-list">
              {picks.slice(1, 4).map(p => <li key={p.card.id}><CardArt card={p.card} small /><span className="grow"><Link to={`/card/${p.card.id}`}>{shortName(p.card)}</Link></span><MoneyPer100 value={per100(p.rate)} short /></li>)}
            </ul></div>}
          </section>
        )}
        {better && best && better.centsPerDollar > best.centsPerDollar && <p className="small muted" style={{ margin: 0 }}>A card you don’t have, the {shortName(better.card)}, would give about {dollars((amount * better.centsPerDollar) / 100)} back on this. See <Link to="/add-next">Which card should I get next?</Link></p>}
      </>}
    </div>
  );
}
