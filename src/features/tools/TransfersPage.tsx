import { useId, useState } from 'react';
import { NoCardsYet, PageIntro } from '../../components/ui';
import { useData } from '../../lib/data';
import { plainify, shortName } from '../../lib/plain';
import { norm } from '../../lib/search';
import { pointsName, ratioWords } from '../../lib/tools/words';
import { useLocal, useToolCtx } from './shared';

export default function TransfersPage() {
  const { currencies } = useData();
  const { owned, wallet } = useToolCtx();
  const [type, setType] = useState<'all' | 'airline' | 'hotel'>('all');
  const [all, setAll] = useLocal('laabh.transfers.all', false);
  const [q, setQ] = useState('');
  const id = useId();
  const mine = new Set([...owned.map(c => c.currencyId), ...Object.keys(wallet.balances)]);
  const myList = currencies.filter(c => c.partners.length && mine.has(c.id));
  const list = all || !myList.length ? currencies.filter(c => c.partners.length) : myList;
  const showingAll = list !== myList;
  const match = (name: string, t: string) => (type === 'all' || t === type) && (!q.trim() || norm(name).includes(norm(q)));
  if (!owned.length && !mine.size) return <div className="stack"><PageIntro emoji="🗺️" title="Turn points into flights & hotels" what="Some bank points can be moved to airlines and hotels." /><NoCardsYet why="Add your cards first. Then we’ll show where your points can go." /></div>;
  return (
    <div className="stack">
      <PageIntro emoji="🗺️" title="Turn points into flights & hotels" what="Some bank points can be moved to airlines and hotels. Sometimes that makes them worth a lot more." />
      {!myList.length && <p className="note" role="status" style={{ margin: 0 }}>Your cards’ points can’t be moved to airlines or hotels. That’s fine — they’re simple to use as they are! Below is what other banks’ points can do.</p>}
      {myList.length > 0 && <button type="button" className="chip" aria-pressed={all} onClick={() => setAll(!all)}>{all ? '✓ ' : ''}Show other banks too</button>}
      <div className="stack-sm">
        <label className="field-label" htmlFor={id}>Which airline or hotel do you like?</label>
        <input id={id} type="search" className="big-search" placeholder="Like Delta, United or Hyatt" value={q} onChange={e => setQ(e.target.value)} autoComplete="off" />
      </div>
      <div className="chips" role="group" aria-label="Show">
        {([['all', 'Everything'], ['airline', '✈️ Airlines'], ['hotel', '🏨 Hotels']] as const).map(([t, l]) => <button key={t} type="button" className="chip" aria-pressed={type === t} onClick={() => setType(t)}>{l}</button>)}
      </div>
      <p className="note" style={{ margin: 0 }}>⚠️ Moving points can’t be undone. Only move them when you’re ready to book.</p>
      {list.map(c => {
        const ps = c.partners.filter(p => match(p.name, p.type));
        const cardsHere = owned.filter(o => o.currencyId === c.id);
        return (
          <section key={c.id} className="panel stack-sm" aria-labelledby={`t-${c.id}`}>
            <h2 id={`t-${c.id}`} style={{ margin: 0 }}>{showingAll && !mine.has(c.id) ? '' : 'Your '}{pointsName(c)} can go to:</h2>
            {cardsHere.length > 0 && <p className="small muted" style={{ margin: 0 }}>From your {cardsHere.map(shortName).join(', ')}</p>}
            {!ps.length ? <p className="muted" style={{ margin: 0 }}>None that match.</p> : (
              <ul className="row-list" aria-label={`${pointsName(c)} partners`}>
                {ps.map(p => (
                  <li key={p.name}>
                    <span className="tool-emoji" aria-hidden="true">{p.type === 'airline' ? '✈️' : '🏨'}</span>
                    <span className="grow"><strong>{p.name}</strong>
                      <span className="small muted" style={{ display: 'block' }}>{ratioWords(p.ratio, pointsName(c), p.type)}{p.note ? `. ${plainify(p.note)}` : ''}</span></span>
                  </li>
                ))}
              </ul>
            )}
            {c.redemptionTips.length > 0 && <details className="more-info"><summary>Tips for {pointsName(c)}</summary><div className="more-body">
              <p className="small muted">The bank calls these “{c.name}”.</p>
              <ul className="bullets">{c.redemptionTips.map(t => <li key={t}>{t}</li>)}</ul></div></details>}
          </section>
        );
      })}
    </div>
  );
}
