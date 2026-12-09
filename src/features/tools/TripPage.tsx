import { Link } from 'react-router-dom';
import { Alert, Button, Col, Flex, Row, Typography } from 'antd';
import { CirclePlus } from 'lucide-react';
import { LinkButton, Page } from '../../components/common';
import { BarList, Block, PageHeader } from '../../components/blocks';
import { CardArt } from '../../components/CardArt';
import { NoCardsYet } from '../../components/ui';
import { money100, per100, plainify, shortName } from '../../lib/plain';
import { TRIP_MODES, rankForTrip } from '../../lib/tools/planner';
import { useToday } from '../../lib/useToday';
import { palette } from '../../theme/palette';
import { dollars, Stepper, ToolResult, TRIP_ICON, useLocal, useToolCtx } from './shared';

export default function TripPage() {
  const { owned, ctx, cards } = useToolCtx();
  const today = useToday();
  const [id, setId] = useLocal('perkpilot.trip.mode', TRIP_MODES[0].id);
  const mode = TRIP_MODES.find(m => m.id === id) ?? TRIP_MODES[0];
  const [amounts, setAmounts] = useLocal<Record<string, number>>('perkpilot.trip.amount', {});
  const amount = amounts[mode.id] ?? mode.amount;
  const picks = rankForTrip(owned, mode, today, ctx);
  const best = picks[0];
  const better = rankForTrip(cards.filter(c => c.status === 'open' && !owned.some(o => o.id === c.id)), mode, today, ctx)[0];
  const header = <PageHeader title="Planning a trip or big purchase?" what="Tap what it’s for. We’ll pick the best card you have, and tell you what to watch out for." />;
  if (!owned.length) return <Page>{header}<NoCardsYet why="Add your cards first so we can pick the best one." /></Page>;
  const copper = palette.dark.copper;
  return (
    <Page>
      {header}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Flex vertical gap={16}>
            <Row gutter={[8, 8]} role="list" aria-label="What is it for?">
              {TRIP_MODES.map(m => {
                const Icon = TRIP_ICON[m.id];
                const on = m.id === mode.id;
                return <Col key={m.id} xs={12} role="listitem"><Button block aria-pressed={on} onClick={() => setId(m.id)} color={on ? 'primary' : 'default'} variant="outlined" icon={Icon && <Icon size={16} aria-hidden="true" />}>{m.label}</Button></Col>;
              })}
            </Row>
            <Block>
              <Flex vertical gap={12}>
                <Typography.Text type="secondary">{mode.blurb}</Typography.Text>
                <Stepper label="About how much will it cost?" value={amount} onChange={v => setAmounts({ ...amounts, [mode.id]: v })} step={100} />
              </Flex>
            </Block>
          </Flex>
        </Col>
        <Col xs={24} lg={14}>
          {!best ? (
            <Alert type="warning" showIcon role="status" title="All your cards add an extra fee (often about $3 for every $100) when you pay in another country. Paying in cash or with a card that has no extra fee saves that money."
              action={<LinkButton to="/add-next" size="small" icon={<CirclePlus size={14} aria-hidden="true" />}>Which card should I get next?</LinkButton>} />
          ) : (
            <Flex vertical gap={16}>
              <ToolResult aria-labelledby="trip-ans">
                <Typography.Text strong style={{ color: copper }}>For {mode.label.toLowerCase()}</Typography.Text>
                <Row gutter={[16, 12]} align="middle" style={{ marginTop: 8 }}>
                  <Col xs={10}><CardArt card={best.card} /></Col>
                  <Col xs={14}>
                    <Typography.Title level={2} id="trip-ans" className="serif" style={{ fontSize: 24, margin: 0 }}>Use your {shortName(best.card)}</Typography.Title>
                    <Typography.Paragraph style={{ margin: '4px 0 0' }}><Typography.Text strong style={{ fontSize: 20, color: copper }}>{money100(per100(best.rate))}</Typography.Text> back for every $100</Typography.Paragraph>
                    <Typography.Text>On {dollars(amount)}, that’s about <strong data-testid="trip-back">{dollars((amount * best.centsPerDollar) / 100)}</strong> back.</Typography.Text>
                  </Col>
                </Row>
              </ToolResult>
              {(best.caveats.length > 0 || mode.big) && <Alert type="info" showIcon title="Good to know" description={<ul style={{ margin: 0, paddingInlineStart: 18 }}>
                {best.caveats.map(c => <li key={c}>{c}</li>)}
                {mode.big && <li>{best.protections.length ? `This card may also protect what you buy: ${best.protections.map(plainify).join(', ')}.` : 'We don’t know of any extra protection on this card. Check with your bank.'}</li>}
              </ul>} />}
              {picks.length > 1 && <Block title="Your cards for this">
                <BarList label="Your cards for this" format={money100} rows={picks.slice(0, 5).map((p, i) => ({ id: p.card.id, value: per100(p.rate), highlight: i === 0, lead: <CardArt card={p.card} size="sm" />, label: <Link to={`/card/${p.card.id}`}>{shortName(p.card)}</Link> }))} />
              </Block>}
              {better && better.centsPerDollar > best.centsPerDollar && <Typography.Text type="secondary">A card you don’t have, the {shortName(better.card)}, would give about {dollars((amount * better.centsPerDollar) / 100)} back on this. See <Link to="/add-next">which card to get next</Link>.</Typography.Text>}
            </Flex>
          )}
        </Col>
      </Row>
    </Page>
  );
}
