import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { shortName, tileFor } from '../../lib/plain';
import { PRESETS, rankAddNext } from '../../lib/tools/planner';
import { bonusWords, matchingPreset, spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { ButtonLink } from '../../ui/Button';
import { Callout } from '../../ui/Callout';
import { CardArt } from '../../ui/CardArt';
import { FilterChip } from '../../ui/Chip';
import { Disclosure } from '../../ui/Disclosure';
import { PageHeader } from '../../ui/PageHeader';
import { Surface } from '../../ui/Surface';
import { dollars, ToolResult, useLocal, useToolCtx } from './shared';

export default function AddNextPage() {
  const { cards, wallet, ctx, owned, pct, cpp } = useToolCtx();
  const today = useToday();
  const [noFee, setNoFee] = useLocal('perkpilot.addnext.nofee', false);
  const [withBonus, setWithBonus] = useLocal('perkpilot.addnext.bonus', false);
  const { spend } = spendOrDefault(wallet.spendProfile);
  const presetName = PRESETS.find(p => p.id === matchingPreset(spend))?.label;
  const ranked = useMemo(() => rankAddNext(cards, owned, spend, today, ctx, pct, cpp)
    .filter(r => !noFee || r.card.annualFeeUsd === 0)
    .sort((a, b) => (withBonus ? b.yearOne - a.yearOne : b.marginal - a.marginal)), [cards, owned, spend, today, ctx, pct, noFee, withBonus]); // eslint-disable-line react-hooks/exhaustive-deps
  const top = ranked.slice(0, 6);
  const best = top[0];
  const amount = (r: typeof best) => (withBonus ? r.yearOne : r.marginal);
  return (
    <div className="page">
      <PageHeader title="Which card should I get next?" what="We look at the cards you have and what you spend. Then we show which new card would add the most money for you each year." />
      <div className="tool-bar">
        <p className="muted tool-sub">
          Using {presetName ? <><strong>{presetName}</strong> spending</> : 'your spending'}. <Link to="/planner">Change what you spend</Link>.
          {!owned.length && ' You haven’t added any cards yet, so each card is shown on its own.'}
        </p>
        <div className="chips" role="group" aria-label="Show">
          <FilterChip selected={noFee} onClick={() => setNoFee(!noFee)}>Only cards with no yearly fee</FilterChip>
          <FilterChip selected={withBonus} onClick={() => setWithBonus(!withBonus)}>Count the welcome bonus (first year)</FilterChip>
        </div>
      </div>
      {!best ? <Callout tone="warning" role="status">No cards match. Try turning off “Only cards with no yearly fee”.</Callout> : <>
        <ToolResult aria-labelledby="an-best" className="tool-answer">
          <div className="answer-hero">
            <div className="answer-art"><CardArt card={best.card} size="fluid" /></div>
            <div className="answer-text">
              <p className="eyebrow">Best next card for you:</p>
              <h2 id="an-best" className="answer-title">{shortName(best.card)}</h2>
              <p className="answer-line">{amount(best) > 0
                ? <>About <span className="hero-amt" data-testid="marginal">{dollars(amount(best))}</span> more for you each year{withBonus ? ' (first year)' : ''}.</>
                : <>None of these would add much for you. Your cards already do a great job!</>}</p>
              {best.categoriesWon.length > 0 && <p className="muted">Best for: {best.categoriesWon.map(c => tileFor(c)?.words ?? c).join(', ')}.</p>}
              <ButtonLink to={`/card/${best.card.id}`} size="lg" iconRight={<ArrowRight />}>See the {shortName(best.card)}</ButtonLink>
            </div>
          </div>
        </ToolResult>
        <Surface title="Other good choices">
          <ol className="ui-list" aria-label="Other cards">
            {top.slice(1).map(r => (
              <li key={r.card.id} className="ui-row">
                <span className="ui-row-lead"><CardArt card={r.card} size="sm" /></span>
                <span className="ui-row-main"><Link className="ui-row-title" to={`/card/${r.card.id}`}>{shortName(r.card)}</Link>
                  <span className="ui-row-sub">{r.card.annualFeeUsd ? `Yearly fee ${dollars(r.card.annualFeeUsd)}` : 'No yearly fee'}{r.card.signupBonus ? ` · Welcome bonus ${bonusWords(r.card.signupBonus)}` : ''}</span></span>
                <span className="ui-row-trail"><span className={amount(r) > 0 ? 'amt-pill' : 'amt-pill is-muted'}>{amount(r) > 0 ? `+${dollars(amount(r))}` : '$0'}</span><span className="ui-row-sub">a year</span></span>
              </li>
            ))}
          </ol>
        </Surface>
        <Disclosure summary="How we figured this out">
          <p>{best.reason}</p>
          {best.card.signupBonus && <p>Welcome bonus: {bonusWords(best.card.signupBonus)} after you spend {dollars(best.card.signupBonus.spendUsd)} in {best.card.signupBonus.months} months (worth about {dollars(best.bonusValue)}). Offers change — check the bank’s website.</p>}
          {best.card.applicationRules.length > 0 && <p>Bank rules: {best.card.applicationRules.join('; ')}.</p>}
          <p>This is just information. We don’t get paid by any bank, and this isn’t advice to apply.</p>
        </Disclosure>
      </>}
    </div>
  );
}
