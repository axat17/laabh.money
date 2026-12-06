import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CardArt } from '../../components/CardArt';
import { PageIntro } from '../../components/ui';
import { shortName, tileFor } from '../../lib/plain';
import { PRESETS, rankAddNext } from '../../lib/tools/planner';
import { bonusWords, matchingPreset, spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { dollars, useLocal, useToolCtx } from './shared';

export default function AddNextPage() {
  const { cards, wallet, ctx, owned, pct, cpp } = useToolCtx();
  const today = useToday();
  const [noFee, setNoFee] = useLocal('laabh.addnext.nofee', false);
  const [withBonus, setWithBonus] = useLocal('laabh.addnext.bonus', false);
  const { spend } = spendOrDefault(wallet.spendProfile);
  const presetName = PRESETS.find(p => p.id === matchingPreset(spend))?.label;
  const ranked = useMemo(() => rankAddNext(cards, owned, spend, today, ctx, pct, cpp)
    .filter(r => !noFee || r.card.annualFeeUsd === 0)
    .sort((a, b) => (withBonus ? b.yearOne - a.yearOne : b.marginal - a.marginal)), [cards, owned, spend, today, ctx, pct, noFee, withBonus]); // eslint-disable-line react-hooks/exhaustive-deps
  const top = ranked.slice(0, 6);
  const best = top[0];
  const amount = (r: typeof best) => (withBonus ? r.yearOne : r.marginal);
  return (
    <div className="stack">
      <PageIntro emoji="➕" title="Which card should I get next?" what="We look at the cards you have and what you spend. Then we show which new card would add the most money for you each year." />
      <p className="muted" style={{ margin: 0 }}>
        Using {presetName ? <><strong>{presetName}</strong> spending</> : 'your spending'}. <Link to="/planner">Change what you spend</Link>.
        {!owned.length && ' You haven’t added any cards yet, so each card is shown on its own.'}
      </p>
      <div className="chips" role="group" aria-label="Show">
        <button type="button" className="chip" aria-pressed={noFee} onClick={() => setNoFee(!noFee)}>{noFee ? '✓ ' : ''}Only cards with no yearly fee</button>
        <button type="button" className="chip" aria-pressed={withBonus} onClick={() => setWithBonus(!withBonus)}>{withBonus ? '✓ ' : ''}Count the welcome bonus (first year)</button>
      </div>
      {!best ? <div className="note" role="status">No cards match. Try turning off “Only cards with no yearly fee”.</div> : <>
        <section className="panel stack tool-result" aria-labelledby="an-best">
          <div className="answer">
            <CardArt card={best.card} size="lg" />
            <div>
              <p className="muted" style={{ margin: 0, fontWeight: 700 }}>Best next card for you:</p>
              <h2 id="an-best" className="use">{shortName(best.card)}</h2>
              <p className="back">{amount(best) > 0
                ? <>About <span className="money" data-testid="marginal">{dollars(amount(best))}</span> more for you each year{withBonus ? ' (first year)' : ''}.</>
                : <>None of these would add much for you. Your cards already do a great job! 🎉</>}</p>
              {best.categoriesWon.length > 0 && <p style={{ margin: 0 }}>Best for: {best.categoriesWon.map(c => tileFor(c)?.words ?? c).join(', ')}.</p>}
            </div>
          </div>
          <div><Link className="btn big" to={`/card/${best.card.id}`}>See the {shortName(best.card)} →</Link></div>
        </section>
        <section aria-labelledby="an-more" className="stack-sm">
          <h2 id="an-more">Other good choices</h2>
          <ol className="row-list" aria-label="Other cards">
            {top.slice(1).map(r => (
              <li key={r.card.id}>
                <CardArt card={r.card} small />
                <span className="grow"><Link to={`/card/${r.card.id}`}>{shortName(r.card)}</Link>
                  <span className="small muted" style={{ display: 'block' }}>{r.card.annualFeeUsd ? `Yearly fee ${dollars(r.card.annualFeeUsd)}` : 'No yearly fee'}{r.card.signupBonus ? ` · Welcome bonus ${bonusWords(r.card.signupBonus)}` : ''}</span></span>
                <span className="right"><span className="money">{amount(r) > 0 ? `+${dollars(amount(r))}` : '$0'}</span><span className="small muted" style={{ display: 'block' }}>a year</span></span>
              </li>
            ))}
          </ol>
        </section>
        <details className="more-info"><summary>How we figured this out</summary><div className="more-body stack-sm">
          <p>{best.reason}</p>
          {best.card.signupBonus && <p>Welcome bonus: {bonusWords(best.card.signupBonus)} after you spend {dollars(best.card.signupBonus.spendUsd)} in {best.card.signupBonus.months} months (worth about {dollars(best.bonusValue)}). Offers change — check the bank’s website.</p>}
          {best.card.applicationRules.length > 0 && <p>Bank rules: {best.card.applicationRules.join('; ')}.</p>}
          <p style={{ margin: 0 }}>This is just information. We don’t get paid by any bank, and this isn’t advice to apply.</p>
        </div></details>
      </>}
    </div>
  );
}
