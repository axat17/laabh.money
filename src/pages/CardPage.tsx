import { Link, useParams } from 'react-router-dom';
import { BadgeCheck, ChevronRight, CircleHelp, Flag, Minus, Plus, RefreshCw, Scale, Shapes, ThumbsUp, TriangleAlert } from 'lucide-react';
import { useValuationCtx } from '../components/ui';
import { STALE_DAYS, reportErrorUrl } from '../config';
import { useData } from '../lib/data';
import { activeRotating, rateFor } from '../lib/earn';
import { diffDays, prettyDate } from '../lib/dates';
import { usd } from '../lib/format';
import { annualValue } from '../lib/periods';
import { howOften, money100, moneyTitle, per100, plainify, portalLine, shortName, tileFor, verdict } from '../lib/plain';
import type { CategoryId } from '../lib/schema';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { Button, ButtonLink } from '../ui/Button';
import { CardArt } from '../ui/CardArt';
import { Badge } from '../ui/Chip';
import { Accordion } from '../ui/Disclosure';
import { EmptyState } from '../ui/EmptyState';
import { benefitIcon, categoryIcon, IconTile } from '../ui/icons';
import { PageHeader } from '../ui/PageHeader';
import { Stat, Surface } from '../ui/Surface';
import { useToast } from '../ui/Toast';
import { usePageTitle } from '../lib/usePageTitle';

const CAP_WORDS = { annual: 'a year', monthly: 'a month', quarterly: 'every 3 months' } as const;

function NotFound() {
  usePageTitle('Card not found');
  return (
    <div className="page">
      <Surface padding="lg"><EmptyState art="search" titleAs="h1" title="We can’t find that card" action={<ButtonLink to="/add" size="lg">Find a card</ButtonLink>}>
        <p className="ui-pagehead-what">The link may be old.</p>
      </EmptyState></Surface>
    </div>
  );
}

export default function CardPage() {
  const { id = '' } = useParams();
  const { cardById, currencyById, categoryById } = useData();
  const { has, actions } = useWallet();
  const ctx = useValuationCtx();
  const toast = useToast();
  const today = useToday();
  const card = cardById(id);
  if (!card) return <NotFound />;
  const owned = has(card.id);
  const name = shortName(card);
  const v = verdict(card);
  const label = (c: string) => tileFor(c)?.label ?? categoryById(c)?.label ?? c;
  const rot = activeRotating(card, today);
  // One row per kind of shopping, using the same ranking numbers as "Which card?" (portal-only rates as an extra line).
  const cats = [...new Set(card.earn.filter(e => !e.rotating).map(e => e.category))];
  const earnRows = cats.map(c => ({ c, r: rateFor(card, c as CategoryId, today, ctx) }))
    .filter(x => x.r.source !== 'base' || x.r.portal)
    .sort((a, b) => b.r.centsPerDollar - a.r.centsPerDollar);
  const base = rateFor(card, 'other', today, { ...ctx });
  const baseCents = Math.round(card.baseEarn * base.cpp * 100) / 100;
  const freeTotal = Math.round(card.benefits.reduce((s, b) => s + annualValue(b), 0));
  const stale = diffDays(card.lastVerified, today) > STALE_DAYS;
  const cur = currencyById(card.currencyId);
  const toggle = () => {
    if (owned) { actions.removeCard(card.id); toast({ text: `Removed ${name}`, action: { label: 'Undo', onClick: () => actions.addCard(card.id) } }); }
    else { actions.addCard(card.id); toast({ text: `Added ${name}`, tone: 'success', action: { label: 'Undo', onClick: () => actions.removeCard(card.id) } }); }
  };
  const VIcon = v.tone === 'yes' ? ThumbsUp : v.tone === 'maybe' ? Scale : CircleHelp;
  const fresh = card.confidence === 'verified'
    ? <Badge tone={stale ? 'warning' : 'success'} icon={stale ? <TriangleAlert /> : <BadgeCheck />}>Checked {prettyDate(card.lastVerified)}</Badge>
    : <Badge tone="warning" icon={<TriangleAlert />}>Not double-checked yet</Badge>;
  const unit = card.rewardType === 'cashback' ? '¢ back' : card.rewardType;
  return (
    <div className="page cp-page">
      <Surface tone="hero" padding="lg" className="cp-hero">
        <div className="cp-hero-grid">
          <div className="cp-art"><CardArt card={card} size="fluid" /></div>
          <div className="cp-hero-text">
            <PageHeader eyebrow={card.network === 'amex' ? card.issuer : `${card.issuer} · ${card.network === 'mastercard' ? 'Mastercard' : card.network === 'visa' ? 'Visa' : card.network[0].toUpperCase() + card.network.slice(1)}`} title={card.name}
              what={`Here is what ${owned ? 'your' : 'the'} ${name} gives you, in plain words.`} />
            <div className="cp-badges">
              <Badge tone="neutral">{card.annualFeeUsd ? `Yearly fee: ${usd(card.annualFeeUsd)}` : 'No yearly fee'}{card.firstYearAnnualFeeWaived ? ' (free the first year)' : ''}</Badge>
              {fresh}
              {owned && <Badge tone="brand" icon={<BadgeCheck />}>In my cards</Badge>}
            </div>
            <div className="btn-row cp-actions">
              <Button variant={owned ? 'secondary' : 'primary'} size={owned ? 'md' : 'lg'} icon={owned ? <Minus /> : <Plus />} onClick={toggle}>{owned ? 'Remove from my cards' : 'Add to my cards'}</Button>
            </div>
          </div>
        </div>
      </Surface>
      {(card.confidence !== 'verified' || stale) && (
        <p className="cp-fresh-note small muted">{card.confidence === 'verified' ? 'That was a while ago — please check with your bank too.' : 'We haven’t double-checked this card yet — check with your bank.'}</p>
      )}

      <div className="split cp-split">
        <div className="page cp-main">
          <Surface className={`cp-verdict tone-v-${v.tone}`} aria-labelledby="v-h">
            <div className="cp-verdict-row">
              <IconTile icon={VIcon} tint={v.tone === 'yes' ? 'green' : v.tone === 'maybe' ? 'amber' : 'slate'} size={48} />
              <div className="grow">
                <h2 id="v-h" className="eyebrow-title">Is this card worth it?</h2>
                <p className="cp-verdict-head">{v.headline}</p>
                <p className="cp-verdict-detail">{v.detail}</p>
              </div>
            </div>
          </Surface>

          <Surface title="What it gives you" description="Dollars back for every $100 you spend.">
            <ul className="ui-list cp-earn">
              {earnRows.map(({ c, r }) => {
                const ci = categoryIcon(c);
                const small = [r.note && r.source !== 'base' ? plainify(r.note) : null, r.cap ? `On the first ${usd(r.cap.amountUsd)} ${CAP_WORDS[r.cap.period]}` : null, portalLine(r)].filter(Boolean).join(' · ');
                return (
                  <li key={c} className="ui-row" data-testid={`earn-${c}`}>
                    <span className="ui-row-lead"><IconTile icon={ci.icon} tint={ci.tint} size={40} /></span>
                    <span className="ui-row-main"><span className="ui-row-title">{c === 'other' ? 'Some stores' : label(c)}</span>{small && <span className="ui-row-sub">{small}</span>}</span>
                    <span className="ui-row-trail"><span className="amt-pill">{money100(per100(r))}</span><span className="sr-only"> back for every $100</span></span>
                  </li>
                );
              })}
              {rot && (
                <li className="ui-row" data-testid="earn-rotating">
                  <span className="ui-row-lead"><IconTile icon={RefreshCw} tint="violet" size={40} /></span>
                  <span className="ui-row-main"><span className="ui-row-title">Right now: {plainify(rot.label ?? rot.categories.map(label).join(', '))}</span><span className="ui-row-sub">A bonus that changes every 3 months (turn it on first)</span></span>
                  <span className="ui-row-trail"><span className="amt-pill">{money100(Math.round(rot.multiplier * base.cpp * 100) / 100)}</span><span className="sr-only"> back for every $100</span></span>
                </li>
              )}
              <li className="ui-row" data-testid="earn-other">
                <span className="ui-row-lead"><IconTile icon={Shapes} tint="slate" size={40} /></span>
                <span className="ui-row-main"><span className="ui-row-title">Everything else</span></span>
                <span className="ui-row-trail"><span className="amt-pill is-muted">{money100(baseCents)}</span><span className="sr-only"> back for every $100</span></span>
              </li>
            </ul>
          </Surface>
        </div>

        <div className="page cp-side">
          <Surface title="Free money" description={freeTotal > 0 ? <span data-testid="card-free-year">Up to {usd(freeTotal)} a year</span> : undefined}
            footer={owned && card.benefits.length > 0 ? <Link className="text-link" to="/free-money">Tick off what you’ve used<ChevronRight size={16} aria-hidden="true" /></Link> : undefined}>
            {card.benefits.length === 0
              ? <p className="muted cp-nofree">This card doesn’t give extra free money for things like Uber or travel. That’s OK — it still pays you back every time you shop.</p>
              : <ul className="ui-list">{card.benefits.map(b => {
                  const bi = benefitIcon(b.name);
                  return (
                    <li key={b.id} className="ui-row cp-free-row">
                      <span className="ui-row-lead"><IconTile icon={bi.icon} tint={bi.tint} size={40} /></span>
                      <span className="ui-row-main"><span className="ui-row-title">{moneyTitle(b)}</span>
                        <span className="ui-row-sub">{howOften(b.period, b.resetBasis)}{b.enrollmentRequired ? ' · turn it on once first' : ''}{b.expiresOn ? ` · ends ${prettyDate(b.expiresOn)}` : ''}</span></span>
                    </li>
                  );
                })}</ul>}
          </Surface>
          {card.signupBonus && (
            <Stat className="ui-surface pad-md cp-bonus" label="Welcome bonus" value={card.signupBonus.unit === 'usd' ? usd(card.signupBonus.amount) : `${card.signupBonus.amount.toLocaleString('en-US')} ${card.signupBonus.unit}`}
              helper={`After you spend ${usd(card.signupBonus.spendUsd)} in ${card.signupBonus.months} months${card.signupBonus.estValueUsd ? ` (worth about ${usd(card.signupBonus.estValueUsd)})` : ''}. Offers change.`} />
          )}
        </div>
      </div>

      <section aria-labelledby="details-h" className="cp-details">
        <div className="section-title"><h2 id="details-h">All the details</h2></div>
        <Accordion items={[
          { id: 'earn', summary: 'How much it pays back, exactly', content: (
            <div className="tablewrap" tabIndex={0} role="region" aria-label="How much this card pays back (scroll sideways)"><table className="ui-table">
              <caption className="sr-only">How much this card pays back</caption>
              <thead><tr><th>Where you shop</th><th>For each $1</th><th>Small print</th></tr></thead>
              <tbody>
                {card.earn.map((e, i) => (
                  <tr key={i}><td>{categoryById(e.category)?.label ?? e.category}</td>
                    <td>{e.multiplier} {unit}{e.cap ? `, on the first ${usd(e.cap.amountUsd)} ${CAP_WORDS[e.cap.period]}` : ''}</td>
                    <td>{plainify([e.rotating ? 'Bonus stores that change every 3 months' : '', e.note].filter(Boolean).join(' · '))}</td></tr>
                ))}
                <tr><td>Everything else</td><td>{card.baseEarn} {unit}</td><td /></tr>
              </tbody></table></div>
          ) },
          { id: 'free', summary: 'Free money, in detail', content: card.benefits.length ? (
            <ul className="cp-free-detail">{card.benefits.map(b => <li key={b.id}><strong>{moneyTitle(b)}.</strong> {plainify(b.description)}{b.enrollmentRequired ? ' You need to turn it on once first.' : ''}</li>)}</ul>
          ) : <p>None.</p> },
          { id: 'facts', summary: 'Card facts', content: (
            <dl className="facts">
              <dt>Points</dt><dd>{card.rewardType === 'cashback' ? 'Cash back' : `${card.currency} — we count each as about ${cur?.cppDefault ?? card.pointValueCents}¢`}</dd>
              <dt>Bank</dt><dd>{card.issuer} ({card.network.toUpperCase()})</dd>
              <dt>Fee for buying abroad</dt><dd>{card.foreignTxFeePct ? `${card.foreignTxFeePct}%` : 'None'}</dd>
              {card.applicationRules.length > 0 && <><dt>Before you apply</dt><dd>{card.applicationRules.map(plainify).join(' ')}</dd></>}
              {card.status === 'closed-to-new' && <><dt>Can I get it?</dt><dd>The bank no longer gives this card to new people.</dd></>}
              <dt>Last checked</dt><dd>{prettyDate(card.lastVerified)}</dd>
            </dl>
          ) },
          { id: 'src', summary: 'Where we got this', content: (
            <ul className="cp-sources">{card.sources.map(s => <li key={s.url}><a href={s.url} rel="noopener noreferrer nofollow" target="_blank">{s.title ?? new URL(s.url).hostname}</a></li>)}</ul>
          ) },
        ]} />
        <p className="cp-report"><a className="text-link" href={reportErrorUrl(card)} target="_blank" rel="noopener noreferrer"><Flag size={16} aria-hidden="true" />&nbsp;Report a mistake</a> <span className="small muted">(opens a form on GitHub)</span></p>
      </section>
    </div>
  );
}
