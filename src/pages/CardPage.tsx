import { Link, useParams } from 'react-router-dom';
import { BadgeCheck, ChevronRight, CircleHelp, Flag, Minus, Plus, RefreshCw, Scale, Shapes, ThumbsUp, TriangleAlert } from 'lucide-react';
import { useValuationCtx } from '../components/ui';
import { STALE_DAYS, cardContext } from '../config';
import { TellUs } from '../components/Feedback';
import { useData } from '../lib/data';
import { activeRotating, rateFor } from '../lib/earn';
import { diffDays, prettyDate } from '../lib/dates';
import { usd } from '../lib/format';
import { annualValue } from '../lib/periods';
import { howOften, money100, moneyTitle, per100, plainify, portalLine, shortName, tileFor, verdict } from '../lib/plain';
import type { CategoryId } from '../lib/schema';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { Button, Collapse, Tag } from 'antd';
import { CardArt } from '../ui/CardArt';
import { benefitIcon, categoryIcon, IconTile } from '../ui/icons';
import { EmptyState } from '../kit/EmptyState';
import { LinkButton } from '../kit/LinkButton';
import { OnVelvet } from '../kit/OnVelvet';
import { PageHeader } from '../kit/PageHeader';
import { Panel } from '../kit/Panel';
import { useToast } from '../kit/toast';
import { UsageBar } from '../features/v5/shared';
import { usePageTitle } from '../lib/usePageTitle';

const CAP_WORDS = { annual: 'a year', monthly: 'a month', quarterly: 'every 3 months' } as const;

function NotFound() {
  usePageTitle('Card not found');
  return (
    <div className="page">
      <Panel padding="lg"><EmptyState art="search" titleAs="h1" title="We can’t find that card" action={<LinkButton to="/add" type="primary" size="large">Find a card</LinkButton>}>
        <p>The link may be old.</p>
      </EmptyState></Panel>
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
    ? <Tag className={stale ? 'is-warn' : 'is-ok'} icon={stale ? <TriangleAlert size={14} aria-hidden="true" /> : <BadgeCheck size={14} aria-hidden="true" />}>Checked {prettyDate(card.lastVerified)}</Tag>
    : <Tag className="is-warn" icon={<TriangleAlert size={14} aria-hidden="true" />}>Not double-checked yet</Tag>;
  const unit = card.rewardType === 'cashback' ? '¢ back' : card.rewardType;
  return (
    <div className="page cp-page">
      <Panel tone="velvet" padding="lg" className="cp-hero">
        <OnVelvet>
          <div className="cp-hero-grid">
            <div className="cp-art"><CardArt card={card} size="fluid" /></div>
            <div className="cp-hero-text">
              <PageHeader eyebrow={card.network === 'amex' ? card.issuer : `${card.issuer} · ${card.network === 'mastercard' ? 'Mastercard' : card.network === 'visa' ? 'Visa' : card.network[0].toUpperCase() + card.network.slice(1)}`} title={card.name}
                what={`Here is what ${owned ? 'your' : 'the'} ${name} gives you, in plain words.`} />
              <div className="cp-badges">
                <Tag>{card.annualFeeUsd ? `Yearly fee: ${usd(card.annualFeeUsd)}` : 'No yearly fee'}{card.firstYearAnnualFeeWaived ? ' (free the first year)' : ''}</Tag>
                {fresh}
                {owned && <Tag className="is-gold" icon={<BadgeCheck size={14} aria-hidden="true" />}>In my cards</Tag>}
              </div>
              <div className="cp-actions">
                <Button type={owned ? 'default' : 'primary'} size="large" icon={owned ? <Minus size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />} onClick={toggle}>{owned ? 'Remove from my cards' : 'Add to my cards'}</Button>
              </div>
            </div>
          </div>
        </OnVelvet>
      </Panel>
      {(card.confidence !== 'verified' || stale) && (
        <p className="cp-fresh-note pp-small pp-muted">{card.confidence === 'verified' ? 'That was a while ago — please check with your bank too.' : 'We haven’t double-checked this card yet — check with your bank.'}</p>
      )}

      <div className="cp-split">
        <div className="page cp-main">
          <Panel className={`cp-verdict tone-v-${v.tone}`} aria-labelledby="v-h">
            <div className="cp-verdict-row">
              <IconTile icon={VIcon} tint={v.tone === 'yes' ? 'green' : v.tone === 'maybe' ? 'amber' : 'slate'} size={48} />
              <div className="grow">
                <h2 id="v-h" className="pp-eyebrow">Is this card worth it?</h2>
                <p className="cp-verdict-head">{v.headline}</p>
                <p className="cp-verdict-detail">{v.detail}</p>
                {owned && card.annualFeeUsd > 0 && <Link className="pp-more-link" to="/worth-it">Check it against your spending<ChevronRight size={16} aria-hidden="true" /></Link>}
              </div>
            </div>
          </Panel>

          <Panel title="What it gives you" description="Dollars back for every $100 you spend.">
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
          </Panel>
        </div>

        <div className="page cp-side">
          <Panel title="Free money" description={freeTotal > 0 ? <span data-testid="card-free-year">Up to {usd(freeTotal)} a year</span> : undefined}
            footer={owned && card.benefits.length > 0 ? <><UsageBar cardId={card.id} /><Link className="pp-more-link" to="/free-money">Tick off what you’ve used<ChevronRight size={16} aria-hidden="true" /></Link></> : undefined}>
            {card.benefits.length === 0
              ? <p className="pp-muted cp-nofree">This card doesn’t give extra free money for things like Uber or travel. That’s OK — it still pays you back every time you shop.</p>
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
          </Panel>
          {card.signupBonus && (
            <Panel tone="gold" className="cp-bonus" title="Welcome bonus" titleAs="h3">
              <p className="cp-bonus-amt num">{card.signupBonus.unit === 'usd' ? usd(card.signupBonus.amount) : `${card.signupBonus.amount.toLocaleString('en-US')} ${card.signupBonus.unit}`}</p>
              <p className="pp-small">{`After you spend ${usd(card.signupBonus.spendUsd)} in ${card.signupBonus.months} months${card.signupBonus.estValueUsd ? ` (worth about ${usd(card.signupBonus.estValueUsd)})` : ''}. Offers change.`}</p>
            </Panel>
          )}
        </div>
      </div>

      <section aria-labelledby="details-h" className="cp-details">
        <h2 id="details-h" className="pp-h2">All the details</h2>
        <Collapse className="cp-collapse" expandIconPlacement="end" items={[
          { key: 'earn', label: 'How much it pays back, exactly', children: (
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
          { key: 'free', label: 'Free money, in detail', children: card.benefits.length ? (
            <ul className="cp-free-detail">{card.benefits.map(b => <li key={b.id}><strong>{moneyTitle(b)}.</strong> {plainify(b.description)}{b.enrollmentRequired ? ' You need to turn it on once first.' : ''}</li>)}</ul>
          ) : <p>None.</p> },
          { key: 'facts', label: 'Card facts', children: (
            <dl className="facts">
              <dt>Points</dt><dd>{card.rewardType === 'cashback' ? 'Cash back' : `${card.currency} — we count each as about ${cur?.cppDefault ?? card.pointValueCents}¢`}</dd>
              <dt>Bank</dt><dd>{card.issuer} ({card.network.toUpperCase()})</dd>
              <dt>Fee for buying abroad</dt><dd>{card.foreignTxFeePct ? `${card.foreignTxFeePct}%` : 'None'}</dd>
              {card.applicationRules.length > 0 && <><dt>Before you apply</dt><dd>{card.applicationRules.map(plainify).join(' ')}</dd></>}
              {card.status === 'closed-to-new' && <><dt>Can I get it?</dt><dd>The bank no longer gives this card to new people.</dd></>}
              <dt>Last checked</dt><dd>{prettyDate(card.lastVerified)}</dd>
            </dl>
          ) },
          { key: 'src', label: 'Where we got this', children: (
            <ul className="cp-sources">{card.sources.map(s => <li key={s.url}><a href={s.url} rel="noopener noreferrer nofollow" target="_blank">{s.title ?? new URL(s.url).hostname}</a></li>)}</ul>
          ) },
        ]} />
        <p className="cp-report"><TellUs kind="data-error" context={cardContext(card)} className="pp-more-link"><Flag size={16} aria-hidden="true" />&nbsp;Report a mistake</TellUs></p>
      </section>
    </div>
  );
}
