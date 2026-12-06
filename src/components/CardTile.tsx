import { Link } from 'react-router-dom';
import type { Card } from '../lib/schema';
import { useWallet } from '../lib/useWallet';
import { usd } from '../lib/format';
import { CardArt } from './CardArt';

export function CardTile({ card }: { card: Card }) {
  const { has, actions } = useWallet();
  const owned = has(card.id);
  return (
    <article className="card-tile" aria-label={card.name}>
      <Link to={`/card/${card.id}`} aria-hidden="true" tabIndex={-1}><CardArt card={card} /></Link>
      <div>
        <h3><Link to={`/card/${card.id}`}>{card.name}</Link></h3>
        <div className="small muted">{card.issuer} · {card.currency}</div>
        <div className="row" style={{ gap: 6, marginTop: 6 }}>
          <span className="badge">{card.annualFeeUsd ? `${usd(card.annualFeeUsd)}/yr` : 'No annual fee'}</span>
          <span className="badge">{card.rewardType}</span>
          {card.status === 'closed-to-new' && <span className="badge warn">Closed to new</span>}
        </div>
      </div>
      <button type="button" className={`btn sm ${owned ? 'secondary' : ''}`} aria-pressed={owned} onClick={() => (owned ? actions.removeCard(card.id) : actions.addCard(card.id))}>
        {owned ? 'In wallet · Remove' : 'Add to wallet'}<span className="sr-only"> {card.name}</span>
      </button>
    </article>
  );
}
