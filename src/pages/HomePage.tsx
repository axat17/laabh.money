import { Link } from 'react-router-dom';
import { CardPicker } from '../components/CardPicker';
import { CardTile } from '../components/CardTile';
import { WalletSummary } from '../components/WalletSummary';
import { useData } from '../lib/data';
import { useWallet } from '../lib/useWallet';
import { useToday } from '../lib/useToday';
import { buildInstances, moneyLeft } from '../lib/benefits';
import { usd } from '../lib/format';
import { prettyDate } from '../lib/dates';
import { usePageTitle } from '../lib/usePageTitle';
import { TAGLINE } from '../config';

const POPULAR = ['chase-sapphire-preferred', 'chase-freedom-unlimited', 'chase-freedom-flex', 'amex-gold', 'amex-platinum', 'citi-double-cash', 'capital-one-venture-x', 'capital-one-savor', 'discover-it-cash-back', 'wells-fargo-active-cash'];

export default function HomePage() {
  usePageTitle();
  const { cards } = useData();
  const { wallet } = useWallet();
  const today = useToday();
  const has = wallet.cardIds.length > 0;
  const popular = (POPULAR.map(id => cards.find(c => c.id === id)).filter(Boolean) as typeof cards).concat(cards.filter(c => c.status === 'open')).filter((c, i, a) => a.indexOf(c) === i && c.status === 'open').slice(0, 6);
  const left = moneyLeft(cards, wallet, today);
  const soon = buildInstances(cards, wallet, today).filter(i => i.expiringSoon && !i.used && !i.expired).sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0)).slice(0, 5);

  return (
    <div className="stack">
      <section className="hero">
        <h1>{TAGLINE.replace('already have.', '')}<span>already have.</span></h1>
        <p>Laabh (लाभ, “gain”) tracks the credits you forget to use, tells you which card to swipe at the grocery store, and reminds you before benefits expire. Free, no login, nothing leaves your browser.</p>
      </section>
      <div className="panel"><CardPicker label={has ? 'Add another card' : 'Start by adding the cards you own'} /></div>

      {has ? (
        <>
          <div className="stats">
            <div className="stat hl"><div className="n">{usd(left.remaining)}</div><div className="l">still on the table this year</div></div>
            <div className="stat"><div className="n">{usd(left.missed)}</div><div className="l">already missed this year</div></div>
            <div className="stat"><div className="n">{usd(left.used)}</div><div className="l">claimed so far</div></div>
          </div>
          {soon.length > 0 && (
            <section className="panel" aria-labelledby="soon-h">
              <h2 id="soon-h">Expiring soon</h2>
              <ul className="list">
                {soon.map(i => <li key={i.usedKey}><strong>{i.benefit.name}</strong> <span className="muted">({i.card.name}) · {usd(i.benefit.valueUsd)}</span> <span className="badge warn">{i.daysLeft === 0 ? 'last day today' : `${i.daysLeft} days left`} · {prettyDate(i.endDate!, false)}</span></li>)}
              </ul>
              <Link to="/benefits">See all benefits</Link>
            </section>
          )}
          <WalletSummary showCards={false} />
          <div className="row"><Link className="btn" to="/best">Which card for…?</Link><Link className="btn secondary" to="/calendar">Reminders &amp; calendar</Link><Link className="btn secondary" to="/wallet">Manage wallet</Link></div>
        </>
      ) : (
        <>
          <section aria-labelledby="pop-h" className="stack">
            <h2 id="pop-h">Popular cards, one tap to add</h2>
            <div className="grid">{popular.map(c => <CardTile key={c.id} card={c} />)}</div>
            <Link to="/cards">Browse every card →</Link>
          </section>
          <section className="prose" aria-labelledby="why-h">
            <h2 id="why-h">What Laabh does</h2>
            <ul>
              <li><strong>Benefits tracker:</strong> every statement credit, grouped by when it resets, with a checkbox so nothing slips.</li>
              <li><strong>Best card by category:</strong> ranks only the cards you hold, using caps, rotating categories and your own point valuations.</li>
              <li><strong>Calendar &amp; reminders:</strong> download an .ics file with alarms 7 and 1 days before each deadline.</li>
              <li><strong>Private by design:</strong> no account, no tracking, no affiliate links. Your wallet lives in your browser.</li>
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
