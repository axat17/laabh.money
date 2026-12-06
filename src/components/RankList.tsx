import { Link } from 'react-router-dom';
import type { RateInfo } from '../lib/earn';
import { CardArt } from './CardArt';

export function RankList({ rows, extraNote }: { rows: RateInfo[]; extraNote?: (r: RateInfo) => string | undefined }) {
  return (
    <ol className="list" style={{ paddingLeft: 0 }}>
      {rows.map((r, i) => (
        <li key={r.card.id} className={i === 0 ? 'panel rank-1' : ''} style={i === 0 ? { marginBottom: 8 } : undefined}>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <span className="badge" aria-label={`Rank ${i + 1}`}>#{i + 1}</span>
            <CardArt card={r.card} small />
            <div className="grow">
              <strong><Link to={`/card/${r.card.id}`}>{r.card.name}</Link></strong>
              <div>{r.reason}</div>
              {extraNote?.(r) && <div className="small"><em>{extraNote(r)}</em></div>}
              {r.notes.map(n => <div key={n} className="small muted">{n}</div>)}
              <div className="row" style={{ gap: 6, marginTop: 4 }}>
                {r.portalOnly && <span className="badge warn">Portal / specific booking only</span>}
                {r.cap && <span className="badge">Capped</span>}
                {r.source === 'rotating' && <span className="badge good">Rotating, active now</span>}
              </div>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
