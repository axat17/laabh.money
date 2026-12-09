import { Link } from 'react-router-dom';
import { CirclePlus } from 'lucide-react';
import { NoCardsYet } from '../../components/ui';
import { money100, per100, plainify, shortName } from '../../lib/plain';
import { TRIP_MODES, rankForTrip } from '../../lib/tools/planner';
import { useToday } from '../../lib/useToday';
import { BarCompare } from '../../ui/BarCompare';
import { ButtonLink } from '../../ui/Button';
import { Callout } from '../../ui/Callout';
import { CardArt } from '../../ui/CardArt';
import { IconTile } from '../../ui/icons';
import { PageHeader } from '../../ui/PageHeader';
import { Surface } from '../../ui/Surface';
import { dollars, Stepper, ToolResult, TRIP_ICON, useLocal, useToolCtx } from './shared';

export default function TripPage() {
  const { owned, ctx, cards } = useToolCtx();
  const today = useToday();
  const [id, setId] = useLocal('perkpilot.trip.mode', TRIP_MODES[0].id);
  const mode = TRIP_MODES.find(m => m.id === id) ?? TRIP_MODES[0];
  const [amounts, setAmounts] = useLocal<Record<string, number>>('perkpilot.trip.amount', {});
  const amount = amounts[mode.id] ?? mode.amount;
  const picks = rankForTrip(owned, mode, today, ctx);
  const best = picks[0];
  const better = rankForTrip(cards.filter(c => c.status === 'open' && !owned.some(o => o.id === c.id)), mode, today, ctx)[0];
  const header = <PageHeader title="Planning a trip or big purchase?" what="Tap what it’s for. We’ll pick the best card you have, and tell you what to watch out for." />;
  if (!owned.length) return <div className="page">{header}<NoCardsYet why="Add your cards first so we can pick the best one." /></div>;
  return (
    <div className="page">
      {header}
      <div className="split is-left">
        <div className="page">
          <ul className="cat-grid trip-grid" aria-label="What is it for?">
            {TRIP_MODES.map(m => {
              const ti = TRIP_ICON[m.id];
              return (
                <li key={m.id}><button type="button" className="cat-tile" aria-pressed={m.id === mode.id} onClick={() => setId(m.id)}>
                  {ti && <IconTile icon={ti.icon} tint={ti.tint} size={40} />}<span>{m.label}</span>
                </button></li>
              );
            })}
          </ul>
          <Surface>
            <p className="muted trip-blurb">{mode.blurb}</p>
            <Stepper label="About how much will it cost?" value={amount} onChange={v => setAmounts({ ...amounts, [mode.id]: v })} step={100} />
          </Surface>
        </div>
        {!best ? (
          <Callout tone="warning" role="status" action={<ButtonLink to="/add-next" variant="secondary" icon={<CirclePlus />}>Which card should I get next?</ButtonLink>}>
            <p>All your cards add an extra fee (often about $3 for every $100) when you pay in another country. Paying in cash or with a card that has no extra fee saves that money.</p>
          </Callout>
        ) : (
          <div className="wc-result sticky-col"><ToolResult aria-labelledby="trip-ans" className="tool-answer">
            <p className="eyebrow">For {mode.label.toLowerCase()}</p>
            <div className="answer-hero">
              <div className="answer-art"><CardArt card={best.card} size="fluid" /></div>
              <div className="answer-text">
                <h2 id="trip-ans" className="answer-title">Use your {shortName(best.card)}</h2>
                <p className="wc-figure"><span className="wc-amt num">{money100(per100(best.rate))}</span> <span className="wc-per">back for every $100</span></p>
                <p>On {dollars(amount)}, that’s about <span className="money-text" data-testid="trip-back">{dollars((amount * best.centsPerDollar) / 100)}</span> back.</p>
              </div>
            </div>
            {(best.caveats.length > 0 || mode.big) && <Callout tone="info" title="Good to know"><ul>
              {best.caveats.map(c => <li key={c}>{c}</li>)}
              {mode.big && <li>{best.protections.length ? `This card may also protect what you buy: ${best.protections.map(plainify).join(', ')}.` : 'We don’t know of any extra protection on this card. Check with your bank.'}</li>}
            </ul></Callout>}
            {picks.length > 1 && <div className="wc-compare"><h3 className="wc-h3">Your cards for this</h3>
              <BarCompare label="Your cards for this" format={money100} rows={picks.slice(0, 5).map((p, i) => ({ id: p.card.id, value: per100(p.rate), highlight: i === 0, lead: <CardArt card={p.card} size="sm" />, label: <Link to={`/card/${p.card.id}`} className="wc-bar-link">{shortName(p.card)}</Link> }))} />
            </div>}
            {better && better.centsPerDollar > best.centsPerDollar && <p className="small muted">A card you don’t have, the {shortName(better.card)}, would give about {dollars((amount * better.centsPerDollar) / 100)} back on this. See <Link to="/add-next">Which card should I get next?</Link></p>}
          </ToolResult></div>
        )}
      </div>
    </div>
  );
}
