import { Link, useParams } from 'react-router-dom';
import { Alert, Button, Col, Collapse, Descriptions, Flex, List, Row, Statistic, Table, Tag, Typography } from '../components/kit';
import { BadgeCheck, Flag, Minus, Plus, RefreshCw, Shapes, TriangleAlert } from 'lucide-react';
import { LinkButton, Page, useToast } from '../components/common';
import { AnswerPanel, Block, EmptyBlock, PageHeader, TileIcon } from '../components/blocks';
import { CardArt, PictureNote } from '../components/CardArt';
import { benefitIcon, categoryIcon } from '../components/icons';
import { useValuationCtx } from '../components/walletUi';
import { STALE_DAYS, cardContext } from '../config';
import { TellUs } from '../components/Feedback';
import { useData } from '../lib/data';
import { activeRotating, rateFor } from '../lib/earn';
import { diffDays, prettyDate } from '../lib/dates';
import { usd } from '../lib/format';
import { annualValue } from '../lib/periods';
import { howOften, money100, moneyTitle, per100, plainify, portalLine, shortName, tileFor, verdict } from '../lib/plain';
import type { CategoryId } from '../lib/schema';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { UsageBar } from '../features/v5/shared';
import { usePageTitle } from '../lib/usePageTitle';

const CAP_WORDS = { annual: 'a year', monthly: 'a month', quarterly: 'every 3 months' } as const;
const ICON = { size: 14, 'aria-hidden': true } as const;

function NotFound() {
  usePageTitle('Card not found');
  return (
    <Page>
      <Typography.Title level={1} className="sr-only">We can’t find that card</Typography.Title>
      <EmptyBlock title="We can’t find that card" action={<LinkButton to="/add" type="primary">Find a card</LinkButton>}>The link may be old.</EmptyBlock>
    </Page>
  );
}

export default function CardPage() {
  const { id = '' } = useParams();
  const { cardById, currencyById, categoryById } = useData();
  const { has, actions } = useWallet();
  const ctx = useValuationCtx();
  const toast = useToast();
  const today = useToday();
  const card = cardById(id);
  if (!card) return <NotFound />;
  const owned = has(card.id);
  const name = shortName(card);
  const v = verdict(card);
  const label = (c: string) => tileFor(c)?.label ?? categoryById(c)?.label ?? c;
  const rot = activeRotating(card, today);
  // One row per kind of shopping, using the same ranking numbers as "Which card?" (portal-only rates as an extra line).
  const cats = [...new Set(card.earn.filter(e => !e.rotating).map(e => e.category))];
  const earnRows = cats.map(c => ({ c, r: rateFor(card, c as CategoryId, today, ctx) }))
    .filter(x => x.r.source !== 'base' || x.r.portal)
    .sort((a, b) => b.r.centsPerDollar - a.r.centsPerDollar);
  const base = rateFor(card, 'other', today, { ...ctx });
  const baseCents = Math.round(card.baseEarn * base.cpp * 100) / 100;
  const freeTotal = Math.round(card.benefits.reduce((s, b) => s + annualValue(b), 0));
  const stale = diffDays(card.lastVerified, today) > STALE_DAYS;
  const cur = currencyById(card.currencyId);
  const toggle = () => {
    if (owned) { actions.removeCard(card.id); toast({ text: `Removed ${name}`, action: { label: 'Undo', onClick: () => actions.addCard(card.id) } }); }
    else { actions.addCard(card.id); toast({ text: `Added ${name}`, tone: 'success', action: { label: 'Undo', onClick: () => actions.removeCard(card.id) } }); }
  };
  const fresh = card.confidence === 'verified'
    ? <Tag color={stale ? 'warning' : 'success'} icon={stale ? <TriangleAlert {...ICON} /> : <BadgeCheck {...ICON} />}>Checked {prettyDate(card.lastVerified)}</Tag>
    : <Tag color="warning" icon={<TriangleAlert {...ICON} />}>Not double-checked yet</Tag>;
  const unit = card.rewardType === 'cashback' ? '¢ back' : card.rewardType;
  const earnItems = [
    ...earnRows.map(({ c, r }) => ({
      key: c, testid: `earn-${c}`, icon: categoryIcon(c), title: c === 'other' ? 'Some stores' : label(c), amt: money100(per100(r)),
      small: [r.note && r.source !== 'base' ? plainify(r.note) : null, r.cap ? `On the first ${usd(r.cap.amountUsd)} ${CAP_WORDS[r.cap.period]}` : null, portalLine(r)].filter(Boolean).join(' · '),
    })),
    ...(rot ? [{ key: 'rot', testid: 'earn-rotating', icon: RefreshCw, title: `Right now: ${plainify(rot.label ?? rot.categories.map(label).join(', '))}`, amt: money100(Math.round(rot.multiplier * base.cpp * 100) / 100), small: 'A bonus that changes every 3 months (turn it on first)' }] : []),
    { key: 'other', testid: 'earn-other', icon: Shapes, title: 'Everything else', amt: money100(baseCents), small: '' },
  ];
  return (
    <Page>
      <AnswerPanel>
        <Row gutter={[24, 16]} align="middle">
          <Col xs={12} md={7}><CardArt card={card} /></Col>
          <Col xs={24} md={17}>
            <PageHeader eyebrow={card.network === 'amex' ? card.issuer : `${card.issuer} · ${card.network === 'mastercard' ? 'Mastercard' : card.network === 'visa' ? 'Visa' : card.network[0].toUpperCase() + card.network.slice(1)}`} title={card.name}
              what={`Here is what ${owned ? 'your' : 'the'} ${name} gives you, in plain words.`} />
            <Flex wrap gap={8} style={{ margin: '12px 0' }}>
              <Tag style={{ margin: 0 }}>{card.annualFeeUsd ? `Yearly fee: ${usd(card.annualFeeUsd)}` : 'No yearly fee'}{card.firstYearAnnualFeeWaived ? ' (free the first year)' : ''}</Tag>
              {fresh}
              {owned && <Tag color="gold" icon={<BadgeCheck {...ICON} />}>In my cards</Tag>}
            </Flex>
            <Button type={owned ? 'default' : 'primary'} ghost={owned} icon={owned ? <Minus size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />} onClick={toggle}>{owned ? 'Remove from my cards' : 'Add to my cards'}</Button>
          </Col>
        </Row>
      </AnswerPanel>
      <PictureNote />
      {(card.confidence !== 'verified' || stale) && (
        <Typography.Text type="secondary">{card.confidence === 'verified' ? 'That was a while ago — please check with your bank too.' : 'We haven’t double-checked this card yet — check with your bank.'}</Typography.Text>
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Flex vertical gap={16}>
            <Block title="Is this card worth it?">
              <Alert type={v.tone === 'yes' ? 'success' : v.tone === 'maybe' ? 'warning' : 'info'} showIcon title={v.headline} description={<>{v.detail}{owned && card.annualFeeUsd > 0 && <> <Link to="/worth-it">Check it against your spending</Link></>}</>} />
            </Block>
            <Block title="What it gives you" description="Dollars back for every $100 you spend.">
              <List dataSource={earnItems} renderItem={e => (
                <List.Item data-testid={e.testid} extra={<Typography.Text strong>{e.amt}<span className="sr-only"> back for every $100</span></Typography.Text>}>
                  <List.Item.Meta avatar={<TileIcon icon={e.icon} />} title={e.title} description={e.small || undefined} />
                </List.Item>
              )} />
            </Block>
          </Flex>
        </Col>
        <Col xs={24} lg={10}>
          <Flex vertical gap={16}>
            <Block title="Free money" description={freeTotal > 0 ? <span data-testid="card-free-year">Up to {usd(freeTotal)} a year</span> : undefined}>
              {card.benefits.length === 0
                ? <Typography.Text type="secondary">This card doesn’t give extra free money for things like Uber or travel. That’s OK — it still pays you back every time you shop.</Typography.Text>
                : <List dataSource={card.benefits} renderItem={b => (
                    <List.Item><List.Item.Meta avatar={<TileIcon icon={benefitIcon(b.name)} />} title={moneyTitle(b)}
                      description={`${howOften(b.period, b.resetBasis)}${b.enrollmentRequired ? ' · turn it on once first' : ''}${b.expiresOn ? ` · ends ${prettyDate(b.expiresOn)}` : ''}`} /></List.Item>
                  )} />}
              {owned && card.benefits.length > 0 && <Flex vertical gap={8} style={{ marginTop: 12 }}><UsageBar cardId={card.id} /><Link to="/free-money">Tick off what you’ve used</Link></Flex>}
            </Block>
            {card.signupBonus && (
              <Block title="Welcome bonus">
                <Statistic value={card.signupBonus.unit === 'usd' ? usd(card.signupBonus.amount) : `${card.signupBonus.amount.toLocaleString('en-US')} ${card.signupBonus.unit}`} />
                <Typography.Text type="secondary">{`After you spend ${usd(card.signupBonus.spendUsd)} in ${card.signupBonus.months} months${card.signupBonus.estValueUsd ? ` (worth about ${usd(card.signupBonus.estValueUsd)})` : ''}. Offers change.`}</Typography.Text>
              </Block>
            )}
          </Flex>
        </Col>
      </Row>

      <section aria-labelledby="details-h">
        <Typography.Title level={2} id="details-h">All the details</Typography.Title>
        <Collapse items={[
          { key: 'earn', label: 'How much it pays back, exactly', children: (
            <Table size="small" pagination={false} scroll={{ x: true }} rowKey={(_, i) => String(i)} aria-label="How much this card pays back"
              columns={[{ title: 'Where you shop', dataIndex: 'where' }, { title: 'For each $1', dataIndex: 'each' }, { title: 'Small print', dataIndex: 'print' }]}
              dataSource={[...card.earn.map(e => ({
                where: categoryById(e.category)?.label ?? e.category,
                each: `${e.multiplier} ${unit}${e.cap ? `, on the first ${usd(e.cap.amountUsd)} ${CAP_WORDS[e.cap.period]}` : ''}`,
                print: plainify([e.rotating ? 'Bonus stores that change every 3 months' : '', e.note].filter(Boolean).join(' · ')),
              })), { where: 'Everything else', each: `${card.baseEarn} ${unit}`, print: '' }]} />
          ) },
          { key: 'free', label: 'Free money, in detail', children: card.benefits.length ? (
            <ul style={{ margin: 0, paddingInlineStart: 18 }}>{card.benefits.map(b => <li key={b.id}><strong>{moneyTitle(b)}.</strong> {plainify(b.description)}{b.enrollmentRequired ? ' You need to turn it on once first.' : ''}</li>)}</ul>
          ) : <p>None.</p> },
          { key: 'facts', label: 'Card facts', children: (
            <Descriptions column={1} size="small" items={[
              { key: 'p', label: 'Points', children: card.rewardType === 'cashback' ? 'Cash back' : `${card.currency} — we count each as about ${cur?.cppDefault ?? card.pointValueCents}¢` },
              { key: 'b', label: 'Bank', children: `${card.issuer} (${card.network.toUpperCase()})` },
              { key: 'f', label: 'Fee for buying abroad', children: card.foreignTxFeePct ? `${card.foreignTxFeePct}%` : 'None' },
              ...(card.applicationRules.length > 0 ? [{ key: 'a', label: 'Before you apply', children: card.applicationRules.map(plainify).join(' ') }] : []),
              ...(card.status === 'closed-to-new' ? [{ key: 'c', label: 'Can I get it?', children: 'The bank no longer gives this card to new people.' }] : []),
              { key: 'l', label: 'Last checked', children: prettyDate(card.lastVerified) },
            ]} />
          ) },
          { key: 'src', label: 'Where we got this', children: (
            <ul style={{ margin: 0, paddingInlineStart: 18 }}>{card.sources.map(s => <li key={s.url}><a href={s.url} rel="noopener noreferrer nofollow" target="_blank">{s.title ?? new URL(s.url).hostname}</a></li>)}</ul>
          ) },
        ]} />
        <Typography.Paragraph style={{ marginTop: 12 }}><TellUs kind="data-error" context={cardContext(card)}><Flag size={14} aria-hidden="true" /> Report a mistake</TellUs></Typography.Paragraph>
      </section>
    </Page>
  );
}
