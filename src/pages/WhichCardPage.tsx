import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, HelpCircle } from 'lucide-react';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/ui';
import { useData } from '../lib/data';
import { bestUnowned, rankCards, type RateInfo } from '../lib/earn';
import { usd } from '../lib/format';
import { CATEGORY_TILES, money100, per100, plainCaveats, plainReason, portalLine, rankForStore, shortName, tileFor, whyText } from '../lib/plain';
import type { CategoryId, Merchant } from '../lib/schema';
import { norm, searchMerchants } from '../lib/search';
import { usePageTitle } from '../lib/usePageTitle';
import { useToday } from '../lib/useToday';
import { BarCompare } from '../ui/BarCompare';
import { Callout } from '../ui/Callout';
import { CardArt } from '../ui/CardArt';
import { Combobox } from '../ui/Combobox';
import { Disclosure } from '../ui/Disclosure';
import { EmptyState } from '../ui/EmptyState';
import { categoryIcon, IconTile } from '../ui/icons';
import { PageHeader } from '../ui/PageHeader';
import { Surface } from '../ui/Surface';

function Answer({ rows, words, hint, store }: { rows: RateInfo[]; words: string; hint?: string; store?: Merchant }) {
  const { cards } = useData();
  const ctx = useValuationCtx();
  const today = useToday();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const wide = window.matchMedia?.('(min-width: 1100px)').matches;
    if (!wide) ref.current?.scrollIntoView?.({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    ref.current?.focus({ preventScroll: true });
  }, [words]);
  const best = rows[0];
  usePageTitle(`Which card for ${words}?`);
  const caveats = plainCaveats(best, { categoryHint: hint, store, today });
  const teaser = store ? null : bestUnowned(cards, rows.map(r => r.card.id), best.category, today, ctx, best);
  const portal = portalLine(best);
  return (
    <Surface as="section" ref={ref} tabIndex={-1} className="wc-answer" padding="lg" tone="hero" aria-labelledby="ans-h">
      <p className="eyebrow">For {words}</p>
      <div className="wc-hero">
        <div className="wc-art"><CardArt card={best.card} size="fluid" /></div>
        <div className="wc-hero-text">
          <h2 id="ans-h" className="wc-use">Use your {shortName(best.card)}</h2>
          <p className="wc-figure" data-testid="answer-per100"><span className="wc-amt num">{money100(per100(best))}</span> <span className="wc-per">back for every $100</span></p>
          {portal && <p className="wc-portal">{portal}</p>}
          <p className="wc-reason">{plainReason(best, words)}</p>
        </div>
      </div>
      {caveats.length > 0 && (
        <Callout tone="info" title="Good to know" className="wc-caveats">
          <ul>{caveats.map(c => <li key={c}>{c}</li>)}</ul>
        </Callout>
      )}
      {rows.length > 1 && (
        <div className="wc-compare">
          <h3 className="wc-h3">All your cards for {words}</h3>
          <BarCompare label={`Your cards for ${words}`} format={money100} rows={rows.map((r, i) => ({
            id: r.card.id, value: per100(r), highlight: i === 0,
            lead: <CardArt card={r.card} size="sm" />,
            label: <Link to={`/card/${r.card.id}`} className="wc-bar-link">{shortName(r.card)}</Link>,
            note: portalLine(r) ?? undefined,
          }))} />
        </div>
      )}
      <Disclosure summary="Why?" icon={<HelpCircle size={18} />} className="wc-why"><p>{whyText(best)}</p></Disclosure>
      {teaser && <p className="small muted wc-teaser">A card you don’t have, the {shortName(teaser.card)}, would give about {usd(per100(teaser), per100(teaser) % 1 ? 2 : 0)} for every $100{teaser.card.annualFeeUsd ? ` (it has a ${usd(teaser.card.annualFeeUsd)} yearly fee)` : ''}. See <Link to="/add-next">Which card should I get next?</Link></p>}
    </Surface>
  );
}

export default function WhichCardPage() {
  const { category, store: storeParam } = useParams();
  const { merchants, categoryById } = useData();
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  const nav = useNavigate();
  const store = storeParam ? merchants.find(m => norm(m.name) === norm(storeParam)) : undefined;
  const tile = category ? tileFor(category) : undefined;
  const search = useCallback((q: string) => searchMerchants(merchants, q), [merchants]);
  const rows = useMemo(() => {
    if (!owned.length) return [];
    if (store) return rankForStore(owned, store, today, ctx);
    if (tile) return rankCards(owned, tile.id as CategoryId, today, ctx);
    return [];
  }, [owned, store, tile, today, ctx]);
  const header = <PageHeader title="Which card?" what="Tap what you’re buying. We’ll tell you which of your cards gives the most back." docTitle={rows.length ? false : 'Which card?'} />;
  if (!owned.length) return <div className="page">{header}<NoCardsYet why="Add your cards first so we can pick the best one." /></div>;
  const answer = rows.length > 0 && (store
    ? <Answer rows={rows} words={store.name} store={store} />
    : tile && <Answer rows={rows} words={tile.words} hint={categoryById(tile.id)?.hint} />);
  return (
    <div className="page">
      {header}
      <div className="split is-left wc-layout">
        <div className="wc-picker">
          <Surface padding="md" className="wc-search">
            <Combobox<Merchant> label="Or type the store name (like Costco, Uber, Amazon)" labelClassName="field-label wc-search-label" placeholder="Store name" size="md"
              listLabel="Matching stores" search={search} getKey={m => m.name} max={5}
              emptyText="We don’t know that store yet. Pick the closest picture instead."
              onSelect={m => nav(`/which-card/store/${encodeURIComponent(m.name)}`)}
              renderOption={m => {
                const ci = categoryIcon(m.category);
                return <><IconTile icon={ci.icon} tint={ci.tint} size={40} /><span className="grow"><strong className="opt-name">{m.name}</strong><span className="opt-sub">{tileFor(m.category)?.label ?? categoryById(m.category)?.label}</span></span><ChevronRight size={18} aria-hidden="true" className="ui-row-chev" /></>;
              }} />
          </Surface>
          <nav aria-label="What are you buying?">
            <ul className="cat-grid">
              {CATEGORY_TILES.map(t => {
                const ci = categoryIcon(t.id);
                return (
                  <li key={t.id}><Link className="cat-tile" to={`/which-card/${t.id}`} aria-current={tile?.id === t.id ? 'page' : undefined}>
                    <IconTile icon={ci.icon} tint={ci.tint} size={40} /><span>{t.label}</span>
                  </Link></li>
                );
              })}
            </ul>
          </nav>
        </div>
        <div className="wc-result sticky-col">
          {category && !tile && <Callout tone="warning" role="status">We don’t know that one. Tap a picture instead.</Callout>}
          {storeParam && !store && <Callout tone="warning" role="status">We don’t know that store yet. Tap a picture instead.</Callout>}
          {answer || (!(category && !tile) && !(storeParam && !store) && (
            <Surface className="wc-placeholder" padding="lg">
              <EmptyState art="search" compact title="Pick what you’re buying">We’ll show the best card here, and how much each of your cards gives back.</EmptyState>
            </Surface>
          ))}
        </div>
      </div>
    </div>
  );
}
