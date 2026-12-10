import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Alert, Button, Col, Collapse, Flex, Input, Row, Typography } from '../components/kit';
import { Combobox } from '../components/Combobox';
import { Search } from 'lucide-react';
import { Page } from '../components/common';
import { AnswerPanel, BarList, Block, EmptyBlock, PageHeader, TileIcon } from '../components/blocks';
import { CardArt, PictureNote } from '../components/CardArt';
import { categoryIcon } from '../components/icons';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/walletUi';
import { useData } from '../lib/data';
import { bestUnowned, rankCards, type RateInfo } from '../lib/earn';
import { prettyDate } from '../lib/dates';
import { usd } from '../lib/format';
import { CATEGORY_TILES, money100, per100, plainCaveats, plainReason, portalLine, rankForStore, shortName, tileFor, whyText } from '../lib/plain';
import type { CategoryId, Merchant } from '../lib/schema';
import { norm, searchMerchants } from '../lib/search';
import { usePageTitle } from '../lib/usePageTitle';
import { useToday } from '../lib/useToday';
import { moneyExact, parseMoney, rankPurchase } from '../lib/v5/purchase';

function Answer({ rows: baseRows, words, hint, store, amount = 0 }: { rows: RateInfo[]; words: string; hint?: string; store?: Merchant; amount?: number }) {
  const { cards } = useData();
  const ctx = useValuationCtx();
  const today = useToday();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const wide = window.matchMedia?.('(min-width: 992px)').matches;
    if (!wide) ref.current?.scrollIntoView?.({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    ref.current?.focus({ preventScroll: true });
  }, [words]);
  // With an amount, cards are ranked by dollars on that purchase (points turned into dollars; portal-only rates stay out).
  const ranked = useMemo(() => amount > 0 ? rankPurchase(baseRows, amount) : null, [baseRows, amount]);
  const rows = ranked ? ranked.map(r => r.rate) : baseRows;
  const cash = (r: RateInfo) => ranked?.find(x => x.rate === r)?.valueUsd ?? 0;
  const best = rows[0];
  usePageTitle(`Which card for ${words}?`);
  const caveats = plainCaveats(best, { categoryHint: hint, store, today });
  const teaser = store ? null : bestUnowned(cards, rows.map(r => r.card.id), best.category, today, ctx, best);
  const portal = portalLine(best);
  const spark = 'var(--brand-text)';
  return (
    <section ref={ref} tabIndex={-1} aria-labelledby="ans-h">
      <Flex vertical gap={16}>
        <AnswerPanel>
          <Typography.Text strong style={{ color: spark }}>For {words}</Typography.Text>
          <Row gutter={[16, 12]} align="middle" style={{ marginTop: 8 }}>
            <Col xs={10} md={9}><CardArt card={best.card} /></Col>
            <Col xs={14} md={15}>
              <Typography.Title level={2} id="ans-h" className="h-display" style={{ fontSize: 26, margin: 0 }}>Use your {shortName(best.card)}</Typography.Title>
              <Typography.Paragraph data-testid="answer-per100" style={{ margin: '4px 0 0' }}><Typography.Text strong style={{ fontSize: 22, color: spark }}>{money100(per100(best))}</Typography.Text> estimated back for every $100</Typography.Paragraph>
              {portal && <Typography.Text type="secondary">{portal}</Typography.Text>}
              {ranked && <Typography.Paragraph data-testid="answer-purchase" style={{ margin: 0 }}>On {moneyExact(amount).replace(/\.00$/, '')}: about <strong>{moneyExact(ranked[0].valueUsd)}</strong> back.</Typography.Paragraph>}
            </Col>
          </Row>
          <Typography.Paragraph type="secondary" style={{ margin: '12px 0 0' }}>{plainReason(best, words)}</Typography.Paragraph>
          <Typography.Paragraph type="secondary" data-testid="answer-basis" className="mt-2 text-sm">Estimate based on the card’s usual rate for this, before any spending limit, with points counted at the values we show under “Why this card?”. Card data last verified <time dateTime={best.card.lastVerified}>{prettyDate(best.card.lastVerified, false)}</time>.</Typography.Paragraph>
        </AnswerPanel>
        {caveats.length > 0 && <Alert type="warning" showIcon title="Good to know" description={<ul style={{ margin: 0, paddingInlineStart: 18 }}>{caveats.map(c => <li key={c}>{c}</li>)}</ul>} />}
        {rows.length > 1 && (
          <Block title={`Next best: all your cards for ${words}`} description={ranked ? `Dollars back on ${moneyExact(amount).replace(/\.00$/, '')}.` : 'Dollars back for every $100 you spend.'}>
            <BarList label={`Your cards for ${words}`} format={ranked ? moneyExact : money100} rows={rows.map((r, i) => ({
              id: r.card.id, value: ranked ? cash(r) : per100(r), highlight: i === 0, lead: <CardArt card={r.card} size="sm" />,
              label: <Link to={`/card/${r.card.id}`}>{shortName(r.card)}</Link>,
              note: [ranked?.find(x => x.rate === r)?.capApplied ? 'Part of this is over the spending limit, so it earns less.' : null, portalLine(r)].filter(Boolean).join(' ') || undefined,
            }))} />
          </Block>
        )}
        <PictureNote />
        <Collapse items={[{ key: 'why', label: 'Why this card?', children: (
          <ul className="m-0 flex list-disc flex-col gap-1.5 ps-5">
            <li><strong>How we worked it out:</strong> {whyText(best)}</li>
            <li><strong>Limits:</strong> {best.cap ? `Only the first ${usd(best.cap.amountUsd)} a ${best.cap.period === 'monthly' ? 'month' : best.cap.period === 'quarterly' ? 'quarter' : 'year'} earns this rate.` : 'We found no spending limit on this rate.'}</li>
            <li><strong>Exclusions and conditions:</strong> {caveats.length ? caveats.join(' ') : 'None listed in our data. Stores can still be coded differently by the card network, so check your bank’s terms.'}</li>
            <li><strong>Compared against:</strong> {rows.length > 1 ? `the other ${rows.length - 1} ${rows.length === 2 ? 'card' : 'cards'} you have, using the same method.` : 'the only card you have. Add more cards to compare.'}</li>
          </ul>) }]} />
        {teaser && <Typography.Text type="secondary">A card you don’t have, the {shortName(teaser.card)}, would give about {usd(per100(teaser), per100(teaser) % 1 ? 2 : 0)} for every $100{teaser.card.annualFeeUsd ? ` (it has a ${usd(teaser.card.annualFeeUsd)} yearly fee)` : ''}. See <Link to="/add-next">which card to get next</Link>.</Typography.Text>}
      </Flex>
    </section>
  );
}

/** "Search for a store": a search box with a pick-list over every store we know (3,000+; the list shows the best 50). */
export function StoreSearch({ onPick, label = 'Search for a store: type the store name (like Costco, Uber, Amazon)', id = 'store-search', initial = '' }: { onPick: (m: Merchant) => void; label?: string; id?: string; initial?: string }) {
  const { merchants, categoryById } = useData();
  const [text, setText] = useState(initial);
  const q = useDeferredValue(text);
  const found = useMemo(() => (q.trim() ? searchMerchants(merchants, q).slice(0, 50) : []), [merchants, q]);
  const options = useMemo(() => found.map(m => ({
    id: m.name,
    label: <Flex align="center" gap={12}><TileIcon icon={categoryIcon(m.category)} /><Flex vertical style={{ minWidth: 0 }}><Typography.Text strong ellipsis>{m.name}</Typography.Text><Typography.Text type="secondary" ellipsis className="text-sm">{tileFor(m.category)?.label ?? categoryById(m.category)?.label}</Typography.Text></Flex></Flex>,
  })), [found, categoryById]);
  const pick = useCallback((name: string) => { const m = found.find(x => x.name === name); setText(''); if (m) onPick(m); }, [found, onPick]);
  return (
    <Flex vertical gap={4}>
      <label htmlFor={id}><Typography.Text strong>{label}</Typography.Text></label>
      <Combobox id={id} value={text} onValueChange={setText} options={options} onPick={pick} prefix={<Search size={16} aria-hidden="true" />} placeholder="Store name"
        notFound={q.trim() ? 'We don’t know that store yet. Pick the closest picture instead.' : null} />
      <span className="sr-only" role="status" aria-live="polite">{q.trim() && q === text ? (found.length === 1 ? '1 store found' : `${found.length} stores found`) : ''}</span>
    </Flex>
  );
}

export default function WhichCardPage() {
  const { category, store: storeParam } = useParams();
  const { merchants, categoryById } = useData();
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  const nav = useNavigate();
  const [amountText, setAmountText] = useState('');
  // "Find my best card" on Home sends what was typed as ?q=…: a known store opens its answer, otherwise it fills the store box.
  const q = useSearchParams()[0].get('q')?.trim() ?? '';
  const typed = useMemo(() => (q && !category && !storeParam ? searchMerchants(merchants, q)[0] : undefined), [q, category, storeParam, merchants]);
  useEffect(() => { if (typed) nav(`/which-card/store/${encodeURIComponent(typed.name)}`, { replace: true }); }, [typed, nav]);
  const amount = parseMoney(amountText);
  const store = storeParam ? merchants.find(m => norm(m.name) === norm(storeParam)) : undefined;
  const tile = category ? tileFor(category) : undefined;
  const rows = useMemo(() => {
    if (!owned.length) return [];
    if (store) return rankForStore(owned, store, today, ctx);
    if (tile) return rankCards(owned, tile.id as CategoryId, today, ctx);
    return [];
  }, [owned, store, tile, today, ctx]);
  const header = <PageHeader title="Which card?" what="Tap what you’re buying. We’ll tell you which of your cards gives the most back." docTitle={rows.length ? false : 'Which card?'} />;
  if (!owned.length) return <Page>{header}<NoCardsYet why="Add your cards first so we can pick the best one." /></Page>;
  const answer = rows.length > 0 && (store
    ? <Answer rows={rows} words={store.name} store={store} amount={amount} />
    : tile && <Answer rows={rows} words={tile.words} hint={categoryById(tile.id)?.hint} amount={amount} />);
  return (
    <Page>
      {header}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Flex vertical gap={16}>
            <Block><StoreSearch initial={q} onPick={m => nav(`/which-card/store/${encodeURIComponent(m.name)}`)} />{q && !typed && !category && !storeParam && <Typography.Text type="secondary" role="status" className="mt-2 block text-sm">We don’t know “{q}” yet. Tap a picture below instead.</Typography.Text>}</Block>
            <Block>
              <Flex vertical gap={4}>
                <label htmlFor="wc-amount"><Typography.Text strong>How much are you spending? <span className="font-normal text-muted-foreground">Optional, you can skip this.</span></Typography.Text></label>
                <Input id="wc-amount" prefix="$" inputMode="decimal" placeholder="Like 250" value={amountText} allowClear autoComplete="off" aria-describedby="wc-amount-help"
                  onChange={e => setAmountText(e.target.value.replace(/[^0-9.,]/g, ''))} />
                <Typography.Text type="secondary" id="wc-amount-help">Add an amount to see estimated dollars back on that purchase. Leave it empty to see dollars back per $100.</Typography.Text>
              </Flex>
            </Block>
            <nav aria-label="What are you buying?">
              <Row gutter={[8, 8]} role="list">
                {CATEGORY_TILES.map(t => {
                  const Icon = categoryIcon(t.id);
                  const on = tile?.id === t.id;
                  return <Col key={t.id} xs={12} sm={8} lg={12} role="listitem"><a href={`#/which-card/${t.id}`} aria-current={on ? 'page' : undefined} className={cn('flex min-h-12 w-full items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium no-underline transition-colors hover:bg-accent', on ? 'border-brand bg-accent ring-1 ring-brand' : 'bg-card')}><Icon size={18} aria-hidden="true" className="shrink-0 text-brand-text" />{t.label}</a></Col>;
                })}
              </Row>
            </nav>
          </Flex>
        </Col>
        <Col xs={24} lg={14}>
          <Flex vertical gap={16}>
            {category && !tile && <Alert type="warning" showIcon role="status" title="We don’t know that one. Tap a picture instead." />}
            {storeParam && !store && <Alert type="warning" showIcon role="status" title="We don’t know that store yet. Tap a picture instead." />}
            {answer || (!(category && !tile) && !(storeParam && !store) && (
              <EmptyBlock title="Pick what you’re buying">We’ll show the best card here, and how much each of your cards gives back. Tip: press {navigator.platform?.includes('Mac') ? '⌘' : 'Ctrl'} K anywhere to search.</EmptyBlock>
            ))}
          </Flex>
        </Col>
      </Row>
    </Page>
  );
}
