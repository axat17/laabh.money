import { ArrowRight, Coins, Sparkles } from 'lucide-react';
import { NoCardsYet } from '../../components/ui';
import { useData } from '../../lib/data';
import { shortName } from '../../lib/plain';
import { portfolioRows } from '../../lib/tools/planner';
import { pointsName, pointsToDollars } from '../../lib/tools/words';
import { ButtonLink } from '../../ui/Button';
import { Callout } from '../../ui/Callout';
import { Disclosure } from '../../ui/Disclosure';
import { IconTile } from '../../ui/icons';
import { PageHeader } from '../../ui/PageHeader';
import { Surface } from '../../ui/Surface';
import { dollars, Stepper, ToolResult, useToolCtx } from './shared';

export default function PointsPage() {
  const { currencies } = useData();
  const { owned, wallet, actions } = useToolCtx();
  const ids = new Set([...owned.map(c => c.currencyId), ...Object.keys(wallet.balances)]);
  const shown = currencies.filter(c => ids.has(c.id) && c.type !== 'cashback');
  const rows = portfolioRows(shown, wallet.balances, wallet.settings.cppOverrides);
  const tot = rows.reduce((a, r) => ({ low: a.low + r.low, mid: a.mid + r.mid, high: a.high + r.high }), { low: 0, mid: 0, high: 0 });
  const value = (id: string) => wallet.settings.cppOverrides[id] ?? currencies.find(c => c.id === id)!.cppDefault;
  return (
    <div className="page">
      <PageHeader title="What are my points worth?" what="Type how many points or miles you have. We’ll show about how much money that is." />
      {!owned.length && !shown.length ? <NoCardsYet why="Add your cards first. Then type your points here." />
        : !shown.length ? (
          <Callout tone="success" role="status" action={<ButtonLink to="/which-card" variant="secondary" icon={<Sparkles />}>Which card should I use?</ButtonLink>}>
            <p>Your cards give cash back, so your rewards are already in dollars. Nothing to work out here.</p>
          </Callout>
        ) : <>
          <ToolResult aria-live="polite">
            <p className="tool-big">Your points are worth about <span className="hero-amt" data-testid="pts-mid">{dollars(tot.mid)}</span>.</p>
            <p className="muted tool-sub">{tot.mid > 0 ? `It could be ${dollars(tot.low)} to ${dollars(tot.high)}, depending on how you use them.` : 'Type how many you have below — you can find it in your bank’s app.'}</p>
          </ToolResult>
          <div className="pts-grid">
            {shown.map(c => {
              const from = owned.filter(o => o.currencyId === c.id);
              const bal = wallet.balances[c.id] ?? 0;
              return (
                <Surface key={c.id} aria-labelledby={`p-${c.id}`} className="pts-card">
                  <div className="pts-head"><IconTile icon={Coins} tint="amber" size={40} />
                    <div className="grow"><h2 id={`p-${c.id}`} className="pts-title">{pointsName(c)}</h2>
                      {from.length > 0 && <p className="small muted">From your {from.map(shortName).join(', ')}</p>}</div>
                  </div>
                  <Stepper label={`How many ${pointsName(c)} do you have?`} value={bal} prefix="" step={1000} onChange={v => actions.setBalance(c.id, v || null)} />
                  <p className="pts-worth">That’s about <span className="money-text">{dollars(pointsToDollars(bal, value(c.id)))}</span>.</p>
                </Surface>
              );
            })}
          </div>
          {shown.some(c => c.partners.length) && <div><ButtonLink to="/transfers" size="lg" iconRight={<ArrowRight />}>Turn points into flights & hotels</ButtonLink></div>}
          <Disclosure summary="How we count">
            {shown.map(c => <p key={c.id}>{pointsName(c)} (the bank calls them “{c.name}”): we count 1,000 as about {dollars(pointsToDollars(1000, value(c.id)))}. Used well for travel, 1,000 can be worth up to {dollars(pointsToDollars(1000, c.cppHigh))}.</p>)}
            <p>Points can disappear if you close the card, so use them first. Airline and hotel points can run out if you don’t use them for a long time.</p>
          </Disclosure>
        </>}
    </div>
  );
}
