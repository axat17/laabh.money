import { Link, useParams } from 'react-router-dom';
import { CardArt } from '../components/CardArt';
import { useToast } from '../components/Toast';
import { MoneyPer100, PageIntro, useValuationCtx } from '../components/ui';
import { STALE_DAYS, reportErrorUrl } from '../config';
import { useData } from '../lib/data';
import { activeRotating, cppFor } from '../lib/earn';
import { diffDays, prettyDate } from '../lib/dates';
import { usd } from '../lib/format';
import { annualValue } from '../lib/periods';
import { benefitEmoji, howOften, moneyTitle, plainify, shortName, tileFor, verdict } from '../lib/plain';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';

export default function CardPage() {
  const { id = '' } = useParams();
  const { cardById, currencyById, categoryById } = useData();
  const { has, actions } = useWallet();
  const ctx = useValuationCtx();
  const toast = useToast();
  const today = useToday();
  const card = cardById(id);
  if (!card) return <div className="stack"><PageIntro title="We can’t find that card" what="The link may be old." /><Link className="btn" to="/add">Find a card</Link></div>;
  const owned = has(card.id);
  const name = shortName(card);
  const v = verdict(card);
  const cpp = cppFor(card, ctx);
  const label = (c: string) => (tileFor(c)?.words ?? categoryById(c)?.label.toLowerCase() ?? c);
  const rot = activeRotating(card, today);
  const gives: { key: string; text: React.ReactNode }[] = [];
  const seen = new Set<string>();
  for (const e of card.earn) {
    if (e.rotating || seen.has(e.category)) continue;
    seen.add(e.category);
    gives.push({ key: e.category, text: <>About <MoneyPer100 value={Math.round(e.multiplier * cpp * 100) / 100} /> on {label(e.category)}{e.note && /book|portal|travel/i.test(e.note) ? ` (${plainify(e.note).toLowerCase()})` : ''}</> });
  }
  if (rot) gives.push({ key: 'rot', text: <>Right now: about <MoneyPer100 value={Math.round(rot.multiplier * cpp * 100) / 100} /> on {plainify(rot.label ?? rot.categories.map(label).join(', ')).toLowerCase()} — a bonus that changes every 3 months (turn it on first)</> });
  gives.push({ key: 'base', text: <>About <MoneyPer100 value={Math.round(card.baseEarn * cpp * 100) / 100} /> on everything else</> });
  const freeTotal = card.benefits.reduce((s, b) => s + annualValue(b), 0);
  const stale = diffDays(card.lastVerified, today) > STALE_DAYS;
  const cur = currencyById(card.currencyId);
  const toggle = () => {
    if (owned) { actions.removeCard(card.id); toast({ text: `Removed ${name}`, action: { label: 'Undo', onClick: () => actions.addCard(card.id) } }); }
    else { actions.addCard(card.id); toast({ text: `✓ Added ${name}`, action: { label: 'Undo', onClick: () => actions.removeCard(card.id) } }); }
  };
  return (
    <div className="stack">
      <div className="answer">
        <CardArt card={card} size="lg" />
        <div className="stack-sm">
          <PageIntro title={card.name} what={`Here is what ${owned ? 'your' : 'the'} ${name} gives you, in plain words.`} />
          <p style={{ fontSize: '1.2rem', fontWeight: 700, margin: 0 }}>{card.annualFeeUsd ? `Yearly fee: ${usd(card.annualFeeUsd)}` : 'No yearly fee'}{card.firstYearAnnualFeeWaived ? ' (free the first year)' : ''}</p>
          <div><button type="button" className={owned ? 'btn secondary' : 'btn big'} onClick={toggle}>{owned ? '✕ Remove from my cards' : '+ Add to my cards'}</button></div>
        </div>
      </div>

      <section className={`verdict ${v.tone}`} aria-labelledby="v-h">
        <h2 id="v-h" style={{ fontSize: '1rem', margin: '0 0 6px' }}>Is this card worth it?</h2>
        <p className="v-head">{v.headline}</p>
        <p style={{ margin: 0 }}>{v.detail}</p>
      </section>

      <section className="panel" aria-labelledby="g-h">
        <h2 id="g-h">What it gives you</h2>
        <ul className="bullets">{gives.map(g => <li key={g.key}>{g.text}</li>)}</ul>
      </section>

      {card.benefits.length === 0 && (
        <section className="panel" aria-labelledby="f-h">
          <h2 id="f-h">🎁 Free money</h2>
          <p style={{ margin: 0 }}>This card doesn’t give extra free money for things like Uber or travel. That’s OK — it still pays you back every time you shop.</p>
        </section>
      )}
      {card.benefits.length > 0 && (
        <section className="panel" aria-labelledby="f-h">
          <h2 id="f-h">🎁 Free money{freeTotal > 0 ? ` — up to ${usd(freeTotal)} a year` : ''}</h2>
          <ul className="row-list">{card.benefits.map(b => (
            <li key={b.id}><span aria-hidden="true" style={{ fontSize: '1.6rem' }}>{benefitEmoji(b.name)}</span>
              <span className="grow"><strong>{moneyTitle(b)}</strong> <span className="muted">{howOften(b.period, b.resetBasis)}</span>
                <span className="small muted" style={{ display: 'block' }}>{plainify(b.description)}{b.enrollmentRequired ? ' You need to turn it on once first.' : ''}{b.expiresOn ? ` Ends ${prettyDate(b.expiresOn)}.` : ''}</span></span></li>))}</ul>
          {owned && <p style={{ margin: '12px 0 0' }}><Link to="/free-money">Tick off what you’ve used →</Link></p>}
        </section>
      )}

      <p className={card.confidence === 'verified' && !stale ? 'muted' : 'note'}>
        {card.confidence === 'verified' ? <>Information checked on {prettyDate(card.lastVerified)}.{stale ? ' That was a while ago — please check with your bank too.' : ''}</> : <>⚠️ We haven’t double-checked this card yet — check with your bank.</>}
      </p>

      <details className="more-info">
        <summary>All the details</summary>
        <div className="more-body stack">
          <div className="tablewrap" tabIndex={0} role="region" aria-label="How much this card pays back (scroll sideways)"><table>
            <caption className="sr-only">How much this card pays back</caption>
            <thead><tr><th>Where you shop</th><th>What you get for each $1</th><th>Small print</th></tr></thead>
            <tbody>
              {card.earn.map((e, i) => (
                <tr key={i}><td>{categoryById(e.category)?.label ?? e.category}</td>
                  <td>{e.multiplier} {card.rewardType === 'cashback' ? '¢ back' : card.rewardType}{e.cap ? `, on the first ${usd(e.cap.amountUsd)} ${e.cap.period === 'annual' ? 'a year' : e.cap.period === 'monthly' ? 'a month' : 'every 3 months'}` : ''}</td>
                  <td>{plainify([e.rotating ? 'Bonus stores that change every 3 months' : '', e.note].filter(Boolean).join(' · '))}</td></tr>
              ))}
              <tr><td>Everything else</td><td>{card.baseEarn} {card.rewardType === 'cashback' ? '¢ back' : card.rewardType}</td><td /></tr>
            </tbody></table></div>
          <dl className="facts">
            <dt>Points</dt><dd>{card.rewardType === 'cashback' ? 'Cash back' : `${card.currency} — we count each as about ${cur?.cppDefault ?? card.pointValueCents}¢`}</dd>
            <dt>Bank</dt><dd>{card.issuer} ({card.network.toUpperCase()})</dd>
            <dt>Fee for buying abroad</dt><dd>{card.foreignTxFeePct ? `${card.foreignTxFeePct}%` : 'None'}</dd>
            {card.signupBonus && <><dt>Welcome bonus</dt><dd>{card.signupBonus.unit === 'usd' ? usd(card.signupBonus.amount) : `${card.signupBonus.amount.toLocaleString('en-US')} ${card.signupBonus.unit}`} after you spend {usd(card.signupBonus.spendUsd)} in {card.signupBonus.months} months{card.signupBonus.estValueUsd ? ` (worth about ${usd(card.signupBonus.estValueUsd)})` : ''}. Offers change.</dd></>}
            {card.applicationRules.length > 0 && <><dt>Before you apply</dt><dd>{card.applicationRules.map(plainify).join(' ')}</dd></>}
            {card.status === 'closed-to-new' && <><dt>Can I get it?</dt><dd>The bank no longer gives this card to new people.</dd></>}
            <dt>Last checked</dt><dd>{prettyDate(card.lastVerified)}</dd>
            <dt>Where we got this</dt><dd>{card.sources.map((s, i) => <span key={s.url}>{i > 0 && ', '}<a href={s.url} rel="noopener noreferrer nofollow" target="_blank">{s.title ?? new URL(s.url).hostname}</a></span>)}</dd>
          </dl>
          <p style={{ margin: 0 }}><a href={reportErrorUrl(card)} target="_blank" rel="noopener noreferrer">Report a mistake</a> <span className="small muted">(opens a form on GitHub)</span></p>
        </div>
      </details>
    </div>
  );
}
