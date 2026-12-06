import { Link } from 'react-router-dom';
import { useData } from '../lib/data';
import { walletSummary } from '../lib/benefits';
import { usd } from '../lib/format';
import { useWallet } from '../lib/useWallet';
import { CardArt } from './CardArt';

export function WalletSummary({ showCards = true }: { showCards?: boolean }) {
  const { cards } = useData();
  const { wallet, actions, has } = useWallet();
  const s = walletSummary(cards, wallet.cardIds);
  if (!s.perCard.length) return null;
  void has;
  return (
    <section aria-labelledby="ws-h" className="stack">
      <h2 id="ws-h">Your wallet at a glance</h2>
      <div className="stats">
        <div className="stat"><div className="n">{s.perCard.length}</div><div className="l">cards</div></div>
        <div className="stat"><div className="n">{usd(s.totalFees)}</div><div className="l">annual fees</div></div>
        <div className="stat"><div className="n">{usd(s.totalBenefits)}</div><div className="l">credits &amp; perks value / yr (face value)</div></div>
        <div className="stat"><div className="n">{usd(s.net)}</div><div className="l">net after fees</div></div>
        <div className="stat"><div className="n">{s.currencies.length}</div><div className="l">currencies: {s.currencies.join(', ')}</div></div>
      </div>
      {showCards && (
        <ul className="list panel" aria-label="Cards in wallet">
          {s.perCard.map(({ card, fee, benefitValue, coverage, paysForItself }) => (
            <li key={card.id}>
              <div className="row">
                <CardArt card={card} small />
                <div className="grow">
                  <strong><Link to={`/card/${card.id}`}>{card.name}</Link></strong>
                  <div className="small muted">{fee ? `${usd(fee)} fee` : 'No annual fee'} · {usd(benefitValue)}/yr in credits</div>
                  {fee > 0 && (
                    <div className="row" style={{ gap: 8, marginTop: 4 }}>
                      <div className="meter grow" role="img" aria-label={`Credits cover ${Math.round((coverage ?? 0) * 100)} percent of the fee`}><i style={{ width: `${Math.min(100, (coverage ?? 0) * 100)}%` }} /></div>
                      <span className={`badge ${paysForItself ? 'good' : 'warn'}`}>{paysForItself ? 'Pays for itself' : `Covers ${Math.round((coverage ?? 0) * 100)}% of fee`}</span>
                    </div>
                  )}
                </div>
                <button className="btn secondary sm" type="button" onClick={() => actions.removeCard(card.id)} aria-label={`Remove ${card.name} from wallet`}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="small muted">Values are the cards' published credits at face value; you only gain what you actually use. Rewards earnings are not included — see <Link to="/best">Best card</Link>.</p>
    </section>
  );
}
