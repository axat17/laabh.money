import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CardArt } from '../../components/CardArt';
import { usd } from '../../lib/format';
import { useToday } from '../../lib/useToday';
import { usePageTitle } from '../../lib/usePageTitle';
import { rankAddNext } from '../../lib/tools/planner';
import { NoSpend, ToolHeader, hasSpend, useToolCtx } from './shared';

export default function AddNextPage() {
  usePageTitle('Which card to add next');
  const { cards, wallet, ctx, owned, pct, cpp } = useToolCtx();
  const today = useToday();
  const [maxFee, setMaxFee] = useState<number>(Infinity);
  const [type, setType] = useState<'all' | 'cashback' | 'points' | 'miles'>('all');
  const [yearOne, setYearOne] = useState(false);
  const ranked = useMemo(() => rankAddNext(cards, owned, wallet.spendProfile, today, ctx, pct, cpp)
    .filter(r => r.card.annualFeeUsd <= maxFee && (type === 'all' || r.card.rewardType === type))
    .sort((a, b) => (yearOne ? b.yearOne - a.yearOne : b.marginal - a.marginal)), [cards, owned, wallet.spendProfile, today, ctx, pct, maxFee, type, yearOne]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="stack">
      <ToolHeader title="Which card should I add next?" intro="Ranks cards you do not own by estimated yearly gain over your current wallet, using your spend profile. Informational only: no affiliate links, no recommendation to apply." />
      {!hasSpend(wallet.spendProfile) ? <NoSpend /> : (
        <>
          <div className="panel row" role="group" aria-label="Filters">
            <label>Max annual fee <select value={String(maxFee)} onChange={e => setMaxFee(e.target.value === 'Infinity' ? Infinity : Number(e.target.value))}>
              <option value="Infinity">Any</option><option value="0">$0 only</option><option value="100">Up to $100</option><option value="300">Up to $300</option></select></label>
            <label>Type <select value={type} onChange={e => setType(e.target.value as typeof type)}>
              <option value="all">All</option><option value="cashback">Cash back</option><option value="points">Points</option><option value="miles">Miles</option></select></label>
            <div className="tabs" role="group" aria-label="View"><button aria-pressed={!yearOne} onClick={() => setYearOne(false)}>Ongoing</button><button aria-pressed={yearOne} onClick={() => setYearOne(true)}>Year one (with bonus)</button></div>
          </div>
          {!owned.length && <p className="small muted">Your wallet is empty, so values below are each card on its own. <Link to="/cards">Add cards you own</Link> for a better comparison.</p>}
          <ol className="list panel" aria-label="Ranked cards">
            {ranked.slice(0, 12).map((r, i) => (
              <li key={r.card.id} className="addnext-item">
                <div className="row">
                  <CardArt card={r.card} small />
                  <div className="grow">
                    <h3><span className="muted">{i + 1}.</span> <Link to={`/card/${r.card.id}`}>{r.card.name.startsWith(r.card.issuer) ? r.card.name : `${r.card.issuer} ${r.card.name}`}</Link></h3>
                    <p className="small muted">{r.reason}</p>
                  </div>
                  <div className="right"><div className="n-big" data-testid="marginal">{usd(yearOne ? r.yearOne : r.marginal)}</div><div className="small muted">{yearOne ? 'year one' : 'per year'}</div></div>
                </div>
                <p className="small">
                  {r.card.signupBonus && <>Sign-up bonus: {r.card.signupBonus.amount.toLocaleString()} {r.card.signupBonus.unit === 'usd' ? 'USD' : r.card.signupBonus.unit} for {usd(r.card.signupBonus.spendUsd)} in {r.card.signupBonus.months} months (≈ {usd(r.bonusValue)}). </>}
                  {r.card.firstYearAnnualFeeWaived && <span className="badge good">First-year fee waived</span>}{' '}
                  {r.card.applicationRules.map(x => <span key={x} className="badge warn">{x}</span>)}
                </p>
              </li>
            ))}
            {!ranked.length && <li>No cards match these filters.</li>}
          </ol>
          <p className="small muted">Estimates assume your spend stays as entered and you use {pct}% of credits. Sign-up bonus values are rough and offers change; check the issuer. Issuer application rules (such as velocity limits) may make you ineligible.</p>
        </>
      )}
    </div>
  );
}
