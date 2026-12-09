import { Alert, Col, Collapse, Flex, Row, Typography } from 'antd';
import { ArrowRight, Coins } from 'lucide-react';
import { LinkButton, Page } from '../../components/common';
import { Block, PageHeader, TileIcon } from '../../components/blocks';
import { NoCardsYet } from '../../components/ui';
import { useData } from '../../lib/data';
import { shortName } from '../../lib/plain';
import { portfolioRows } from '../../lib/tools/planner';
import { pointsName, pointsToDollars } from '../../lib/tools/words';
import { palette } from '../../theme/palette';
import { dollars, Stepper, ToolResult, useToolCtx } from './shared';

export default function PointsPage() {
  const { currencies } = useData();
  const { owned, wallet, actions } = useToolCtx();
  const ids = new Set([...owned.map(c => c.currencyId), ...Object.keys(wallet.balances)]);
  const shown = currencies.filter(c => ids.has(c.id) && c.type !== 'cashback');
  const rows = portfolioRows(shown, wallet.balances, wallet.settings.cppOverrides);
  const tot = rows.reduce((a, r) => ({ low: a.low + r.low, mid: a.mid + r.mid, high: a.high + r.high }), { low: 0, mid: 0, high: 0 });
  const value = (id: string) => wallet.settings.cppOverrides[id] ?? currencies.find(c => c.id === id)!.cppDefault;
  return (
    <Page>
      <PageHeader title="What are my points worth?" what="Type how many points or miles you have. We’ll show about how much money that is." />
      {!owned.length && !shown.length ? <NoCardsYet why="Add your cards first. Then type your points here." />
        : !shown.length ? (
          <Alert type="success" showIcon role="status" title="Your cards give cash back, so your rewards are already in dollars. Nothing to work out here."
            action={<LinkButton to="/which-card" size="small">Which card should I use?</LinkButton>} />
        ) : <>
          <ToolResult aria-live="polite">
            <Typography.Title level={2} className="serif" style={{ fontSize: 24, margin: 0 }}>Your points are worth about <span style={{ color: palette.dark.yellow }} data-testid="pts-mid">{dollars(tot.mid)}</span>.</Typography.Title>
            <Typography.Text type="secondary">{tot.mid > 0 ? `It could be ${dollars(tot.low)} to ${dollars(tot.high)}, depending on how you use them.` : 'Type how many you have below — you can find it in your bank’s app.'}</Typography.Text>
          </ToolResult>
          <Row gutter={[16, 16]}>
            {shown.map(c => {
              const from = owned.filter(o => o.currencyId === c.id);
              const bal = wallet.balances[c.id] ?? 0;
              return (
                <Col key={c.id} xs={24} md={12}>
                  <Block aria-labelledby={`p-${c.id}`} title={<Flex align="center" gap={8}><TileIcon icon={Coins} /><span id={`p-${c.id}`}>{pointsName(c)}</span></Flex>}
                    description={from.length > 0 ? `From your ${from.map(shortName).join(', ')}` : undefined}>
                    <Flex vertical gap={8}>
                      <Stepper label={`How many ${pointsName(c)} do you have?`} value={bal} prefix="" step={1000} onChange={v => actions.setBalance(c.id, v || null)} />
                      <Typography.Text>That’s about <strong>{dollars(pointsToDollars(bal, value(c.id)))}</strong>.</Typography.Text>
                    </Flex>
                  </Block>
                </Col>
              );
            })}
          </Row>
          {shown.some(c => c.partners.length) && <div><LinkButton to="/transfers" icon={<ArrowRight size={16} aria-hidden="true" />} iconPlacement="end">Turn points into flights & hotels</LinkButton></div>}
          <Collapse items={[{ key: 'how', label: 'How we count', children: <>
            {shown.map(c => <p key={c.id}>{pointsName(c)} (the bank calls them “{c.name}”): we count 1,000 as about {dollars(pointsToDollars(1000, value(c.id)))}. Used well for travel, 1,000 can be worth up to {dollars(pointsToDollars(1000, c.cppHigh))}.</p>)}
            <p>Points can disappear if you close the card, so use them first. Airline and hotel points can run out if you don’t use them for a long time.</p></> }]} />
        </>}
    </Page>
  );
}
