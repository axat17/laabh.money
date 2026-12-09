import { useId, useState } from 'react';
import { BedDouble, Plane, Search } from 'lucide-react';
import { NoCardsYet } from '../../components/ui';
import { useData } from '../../lib/data';
import { plainify, shortName } from '../../lib/plain';
import { norm } from '../../lib/search';
import { pointsName, ratioWords } from '../../lib/tools/words';
import { Callout } from '../../ui/Callout';
import { FilterChip } from '../../ui/Chip';
import { Disclosure } from '../../ui/Disclosure';
import { IconTile } from '../../ui/icons';
import { PageHeader } from '../../ui/PageHeader';
import { Surface } from '../../ui/Surface';
import { useLocal, useToolCtx } from './shared';

export default function TransfersPage() {
  const { currencies } = useData();
  const { owned, wallet } = useToolCtx();
  const [type, setType] = useState<'all' | 'airline' | 'hotel'>('all');
  const [all, setAll] = useLocal('perkpilot.transfers.all', false);
  const [q, setQ] = useState('');
  const id = useId();
  const mine = new Set([...owned.map(c => c.currencyId), ...Object.keys(wallet.balances)]);
  const myList = currencies.filter(c => c.partners.length && mine.has(c.id));
  const list = all || !myList.length ? currencies.filter(c => c.partners.length) : myList;
  const showingAll = list !== myList;
  const match = (name: string, t: string) => (type === 'all' || t === type) && (!q.trim() || norm(name).includes(norm(q)));
  const header = (what: string) => <PageHeader title="Turn points into flights & hotels" what={what} />;
  if (!owned.length && !mine.size) return <div className="page">{header('Some bank points can be moved to airlines and hotels.')}<NoCardsYet why="Add your cards first. Then we’ll show where your points can go." /></div>;
  return (
    <div className="page">
      {header('Some bank points can be moved to airlines and hotels. Sometimes that makes them worth a lot more.')}
      {!myList.length && <Callout tone="info" role="status">Your cards’ points can’t be moved to airlines or hotels. That’s fine — they’re simple to use as they are! Below is what other banks’ points can do.</Callout>}
      <Surface className="tr-filters">
        <div className="tr-filter-grid">
          <div>
            <label className="field-label" htmlFor={id}>Which airline or hotel do you like?</label>
            <div className="ui-combo is-md"><div className="ui-combo-field"><Search className="ui-combo-icon" size={18} aria-hidden="true" />
              <input id={id} type="search" placeholder="Like Delta, United or Hyatt" value={q} onChange={e => setQ(e.target.value)} autoComplete="off" /></div></div>
          </div>
          <div className="chips" role="group" aria-label="Show">
            {([['all', 'Everything'], ['airline', 'Airlines'], ['hotel', 'Hotels']] as const).map(([t, l]) => <FilterChip key={t} selected={type === t} onClick={() => setType(t)}
              icon={t === 'airline' ? <Plane /> : t === 'hotel' ? <BedDouble /> : undefined}>{l}</FilterChip>)}
            {myList.length > 0 && <FilterChip selected={all} onClick={() => setAll(!all)}>Show other banks too</FilterChip>}
          </div>
        </div>
      </Surface>
      <Callout tone="warning">Moving points can’t be undone. Only move them when you’re ready to book.</Callout>
      <div className="tr-grid">
        {list.map(c => {
          const ps = c.partners.filter(p => match(p.name, p.type));
          const cardsHere = owned.filter(o => o.currencyId === c.id);
          return (
            <Surface key={c.id} aria-labelledby={`t-${c.id}`} title={undefined}>
              <h2 id={`t-${c.id}`} className="ui-surface-title">{showingAll && !mine.has(c.id) ? '' : 'Your '}{pointsName(c)} can go to:</h2>
              {cardsHere.length > 0 && <p className="small muted">From your {cardsHere.map(shortName).join(', ')}</p>}
              {!ps.length ? <p className="muted">None that match.</p> : (
                <ul className="ui-list tr-list" aria-label={`${pointsName(c)} partners`}>
                  {ps.map(p => (
                    <li key={p.name} className="ui-row">
                      <span className="ui-row-lead"><IconTile icon={p.type === 'airline' ? Plane : BedDouble} tint={p.type === 'airline' ? 'sky' : 'violet'} size={32} /></span>
                      <span className="ui-row-main"><span className="ui-row-title">{p.name}</span>
                        <span className="ui-row-sub">{ratioWords(p.ratio, pointsName(c), p.type)}{p.note ? `. ${plainify(p.note)}` : ''}</span></span>
                    </li>
                  ))}
                </ul>
              )}
              {c.redemptionTips.length > 0 && <Disclosure summary={`Tips for ${pointsName(c)}`} className="tr-tips">
                <p className="small muted">The bank calls these “{c.name}”.</p>
                <ul>{c.redemptionTips.map(t => <li key={t}>{t}</li>)}</ul></Disclosure>}
            </Surface>
          );
        })}
      </div>
    </div>
  );
}
