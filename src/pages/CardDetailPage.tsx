import { Link, useParams } from 'react-router-dom';
import { CardArt } from '../components/CardArt';
import { useData } from '../lib/data';
import { diffDays, prettyDate } from '../lib/dates';
import { usd } from '../lib/format';
import { PERIOD_LABEL, annualValue } from '../lib/periods';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { usePageTitle } from '../lib/usePageTitle';
import { STALE_DAYS, reportErrorUrl } from '../config';

export default function CardDetailPage() {
  const { id = '' } = useParams();
  const { cardById, currencyById, categoryById } = useData();
  const { has, actions } = useWallet();
  const today = useToday();
  const card = cardById(id);
  usePageTitle(card ? `${card.name} (${card.issuer})` : 'Card not found');
  if (!card) return <div className="stack"><h1>Card not found</h1><p><Link to="/cards">Browse all cards</Link></p></div>;
  const age = diffDays(card.lastVerified, today);
  const stale = age > STALE_DAYS;
  const owned = has(card.id);
  const cur = currencyById(card.currencyId);
  const totalBenefits = card.benefits.reduce((s, b) => s + annualValue(b), 0);
  return (
    <div className="stack">
      <p className="small"><Link to="/cards">← All cards</Link></p>
      <div className="row" style={{ alignItems: 'flex-start', gap: 20 }}>
        <div style={{ width: 260, maxWidth: '100%' }}><CardArt card={card} /></div>
        <div className="grow stack" style={{ minWidth: 240 }}>
          <h1 style={{ margin: 0 }}>{card.name}</h1>
          <div className="muted">{card.issuer} · {card.network[0].toUpperCase() + card.network.slice(1)} · {card.currency}</div>
          <div className="row" style={{ gap: 6 }}>
            <span className="badge">{card.annualFeeUsd ? `${usd(card.annualFeeUsd)}/yr` : 'No annual fee'}{card.firstYearAnnualFeeWaived ? ' (first year waived)' : ''}</span>
            <span className="badge">{card.foreignTxFeePct ? `${card.foreignTxFeePct}% foreign fee` : 'No foreign transaction fee'}</span>
            {card.status === 'closed-to-new' && <span className="badge warn">Closed to new applicants</span>}
            {totalBenefits > 0 && <span className="badge">{usd(totalBenefits)}/yr in credits</span>}
          </div>
          <div><button type="button" className={`btn ${owned ? 'secondary' : ''}`} aria-pressed={owned} onClick={() => (owned ? actions.removeCard(card.id) : actions.addCard(card.id))}>{owned ? 'In your wallet · Remove' : 'Add to my wallet'}</button></div>
        </div>
      </div>

      <section className="panel stack" aria-labelledby="trust-h">
        <h2 id="trust-h">How current is this?</h2>
        <div className="row">
          <span className={`badge ${card.confidence === 'verified' ? 'good' : 'warn'}`}>{card.confidence === 'verified' ? 'Verified' : 'Unverified: needs a check'}</span>
          <span>Last verified <time dateTime={card.lastVerified}>{prettyDate(card.lastVerified)}</time></span>
          {stale && <span className="badge bad">Over {STALE_DAYS} days old. Confirm details with the issuer.</span>}
        </div>
        <div className="small">Sources: {card.sources.map((s, i) => <span key={s.url}>{i > 0 && ', '}<a href={s.url} rel="noopener noreferrer nofollow" target="_blank">{s.title ?? new URL(s.url).hostname}</a></span>)}</div>
        <div><a className="btn secondary sm" href={reportErrorUrl(card)} target="_blank" rel="noopener noreferrer">Report an error</a> <span className="small muted">opens a prefilled GitHub issue</span></div>
      </section>

      <section className="panel" aria-labelledby="earn-h">
        <h2 id="earn-h">Earning</h2>
        <div className="tablewrap"><table>
          <thead><tr><th>Category</th><th>Rate</th><th>Notes</th></tr></thead>
          <tbody>
            {card.earn.map((e, i) => (
              <tr key={i}><td>{categoryById(e.category)?.label ?? e.category}</td>
                <td className="nowrap"><strong>{e.multiplier}x</strong>{e.cap ? ` on first ${usd(e.cap.amountUsd)}/${e.cap.period === 'annual' ? 'yr' : e.cap.period === 'monthly' ? 'mo' : 'qtr'}, then ${e.multiplierAfterCap ?? card.baseEarn}x` : ''}</td>
                <td>{[e.rotating ? 'Rotating categories' : '', e.note].filter(Boolean).join(' · ')}</td></tr>
            ))}
            <tr><td>Everything else</td><td><strong>{card.baseEarn}x</strong></td><td /></tr>
          </tbody></table></div>
        <p className="small muted">{card.currency} valued at ~{cur ? `${cur.cppDefault}¢ (range ${cur.cppLow}–${cur.cppHigh}¢)` : `${card.pointValueCents}¢`} each for ranking. See <Link to="/methodology">methodology</Link>.</p>
      </section>

      {card.rotatingSchedule.length > 0 && (
        <section className="panel" aria-labelledby="rot-h"><h2 id="rot-h">Rotating categories</h2>
          <ul className="list">{[...card.rotatingSchedule].sort((a, b) => a.year - b.year || a.quarter - b.quarter).map(r => (
            <li key={`${r.year}-${r.quarter}`}><strong>Q{r.quarter} {r.year}:</strong> {r.label ?? r.categories.join(', ')} at {r.multiplier}x{r.capUsd ? ` (up to ${usd(r.capUsd)})` : ''}{r.activationRequired ? ' · activation required' : ''}</li>))}</ul></section>
      )}

      {card.benefits.length > 0 && (
        <section className="panel" aria-labelledby="ben-h"><h2 id="ben-h">Credits &amp; benefits</h2>
          <ul className="list">{card.benefits.map(b => (
            <li key={b.id}><div className="row"><strong className="grow">{b.name}</strong><span>{usd(b.valueUsd)} {PERIOD_LABEL[b.period].toLowerCase()}{b.resetBasis === 'anniversary' ? ' (card anniversary)' : ''}</span></div>
              <div className="small muted">{b.description}{b.howToUse ? ` How: ${b.howToUse}` : ''}</div>
              <div className="row" style={{ gap: 6 }}>{b.enrollmentRequired && <span className="badge">Enrollment required</span>}{b.expiresOn && <span className="badge warn">Ends {prettyDate(b.expiresOn)}</span>}</div></li>))}</ul></section>
      )}

      {(card.signupBonus || card.applicationRules.length > 0) && (
        <section className="panel stack" aria-labelledby="app-h"><h2 id="app-h">Applying</h2>
          {card.signupBonus && <p><strong>Sign-up bonus:</strong> {card.signupBonus.unit === 'usd' ? usd(card.signupBonus.amount) : `${card.signupBonus.amount.toLocaleString('en-US')} ${card.signupBonus.unit}`} after {usd(card.signupBonus.spendUsd)} spend in {card.signupBonus.months} months{card.signupBonus.estValueUsd ? ` (worth about ${usd(card.signupBonus.estValueUsd)})` : ''}. {card.signupBonus.note ?? 'Offers change; check the issuer.'}</p>}
          {card.applicationRules.length > 0 && <ul>{card.applicationRules.map(r => <li key={r}>{r}</li>)}</ul>}
        </section>
      )}
      {card.tags.length > 0 && <p className="small muted">Tags: {card.tags.join(', ')}</p>}
    </div>
  );
}
