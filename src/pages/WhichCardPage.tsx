import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { categoryIcon, IconTile } from '../ui/icons';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CardArt } from '../components/CardArt';
import { MoneyPer100, NoCardsYet, PageIntro, useOwnedCards, useValuationCtx } from '../components/ui';
import { useData } from '../lib/data';
import { bestUnowned, rankCards, type RateInfo } from '../lib/earn';
import { usd } from '../lib/format';
import { CATEGORY_TILES, per100, plainCaveats, plainReason, rankForStore, shortName, tileFor, whyText } from '../lib/plain';
import type { CategoryId, Merchant } from '../lib/schema';
import { norm, searchMerchants } from '../lib/search';
import { useToday } from '../lib/useToday';

function Answer({ rows, words, hint, store }: { rows: RateInfo[]; words: string; hint?: string; store?: Merchant }) {
  const { cards } = useData();
  const ctx = useValuationCtx();
  const today = useToday();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.scrollIntoView?.({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); ref.current?.focus({ preventScroll: true }); }, [words]);
  const best = rows[0];
  const caveats = plainCaveats(best, { categoryHint: hint, store, today });
  const teaser = store ? null : bestUnowned(cards, rows.map(r => r.card.id), best.category, today, ctx, best);
  return (
    <section ref={ref} tabIndex={-1} className="panel stack" aria-labelledby="ans-h" style={{ scrollMarginTop: 80 }}>
      <p className="muted" style={{ margin: 0, fontWeight: 700 }}>For {words}:</p>
      <div className="answer">
        <CardArt card={best.card} size="lg" />
        <div>
          <h2 id="ans-h" className="use">Use your {shortName(best.card)}</h2>
          <p className="back">You get about <MoneyPer100 value={per100(best)} />.</p>
          <p style={{ margin: 0 }}>{plainReason(best, words)}</p>
        </div>
      </div>
      {caveats.length > 0 && <div className="note"><strong>Good to know</strong><ul>{caveats.map(c => <li key={c}>{c}</li>)}</ul></div>}
      <details className="more-info"><summary>Why?</summary><div className="more-body"><p style={{ margin: 0 }}>{whyText(best)}</p></div></details>
      {rows.length > 1 && (
        <div>
          <h3>Your other cards</h3>
          <ul className="row-list">
            {rows.slice(1).map(r => (
              <li key={r.card.id}><CardArt card={r.card} small /><span className="grow"><Link to={`/card/${r.card.id}`}>{shortName(r.card)}</Link></span><MoneyPer100 value={per100(r)} short /></li>
            ))}
          </ul>
        </div>
      )}
      {teaser && <p className="small muted" style={{ margin: 0 }}>A card you don’t have, the {shortName(teaser.card)}, would give about {usd(per100(teaser), per100(teaser) % 1 ? 2 : 0)} for every $100{teaser.card.annualFeeUsd ? ` (it has a ${usd(teaser.card.annualFeeUsd)} yearly fee)` : ''}. See <Link to="/add-next">Which card should I get next?</Link></p>}
    </section>
  );
}

export default function WhichCardPage() {
  const { category, store: storeParam } = useParams();
  const { merchants, categoryById } = useData();
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const id = useId();
  const store = storeParam ? merchants.find(m => norm(m.name) === norm(storeParam)) : undefined;
  const tile = category ? tileFor(category) : undefined;
  const found = useMemo(() => searchMerchants(merchants, q).slice(0, 5), [merchants, q]);
  const rows = useMemo(() => {
    if (!owned.length) return [];
    if (store) return rankForStore(owned, store, today, ctx);
    if (tile) return rankCards(owned, tile.id as CategoryId, today, ctx);
    return [];
  }, [owned, store, tile, today, ctx]);
  return (
    <div className="stack">
      <PageIntro emoji="🛒" title="Which card?" what="Tap what you’re buying. We’ll tell you which of your cards gives the most back." />
      {!owned.length ? <NoCardsYet why="Add your cards first so we can pick the best one." /> : <>
        <ul className="cat-grid" aria-label="What are you buying?" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {CATEGORY_TILES.map(t => (
            <li key={t.id} style={{ display: 'grid' }}><Link className="cat-tile" to={`/which-card/${t.id}`} aria-current={tile?.id === t.id ? 'page' : undefined}>
              <IconTile icon={categoryIcon(t.id).icon} tint={categoryIcon(t.id).tint} size={48} />{t.label}
            </Link></li>
          ))}
        </ul>
        <div>
          <label className="field-label" htmlFor={id} style={{ fontSize: '1.05rem' }}>Or type the store name (like Costco, Uber, Amazon)</label>
          <input id={id} type="search" className="big-search" autoComplete="off" placeholder="Store name" value={q} onChange={e => setQ(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && found[0]) { nav(`/which-card/store/${encodeURIComponent(found[0].name)}`); setQ(''); } }} />
          {q.trim() && (
            <ul className="results" aria-label="Matching stores">
              {found.length === 0 && <li className="muted">We don’t know that store yet. Pick the closest picture above instead.</li>}
              {found.map(m => (
                <li key={m.name}><Link to={`/which-card/store/${encodeURIComponent(m.name)}`} onClick={() => setQ('')}>
                  <IconTile icon={categoryIcon(m.category).icon} tint={categoryIcon(m.category).tint} size={40} />
                  <span className="grow"><strong>{m.name}</strong><span className="small muted" style={{ display: 'block' }}>{tileFor(m.category)?.label ?? categoryById(m.category)?.label}</span></span>
                </Link></li>
              ))}
            </ul>
          )}
        </div>
        {category && !tile && <p className="note">We don’t know that one. Tap a picture above.</p>}
        {storeParam && !store && <p className="note">We don’t know that store yet. Tap a picture above.</p>}
        {rows.length > 0 && (store
          ? <Answer rows={rows} words={store.name} store={store} />
          : tile && <Answer rows={rows} words={tile.words} hint={categoryById(tile.id)?.hint} />)}
      </>}
    </div>
  );
}
