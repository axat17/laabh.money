import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Col, Collapse, Flex, List, Row, Tag, Typography } from 'antd';
import { ArrowRight } from 'lucide-react';
import { shortName, tileFor } from '../../lib/plain';
import { PRESETS, rankAddNext } from '../../lib/tools/planner';
import { bonusWords, matchingPreset, spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { Chip, LinkButton, Page } from '../../components/common';
import { Block, PageHeader } from '../../components/blocks';
import { CardArt } from '../../components/CardArt';
import { palette } from '../../theme/palette';
import { dollars, ToolResult, useLocal, useToolCtx } from './shared';

export default function AddNextPage() {
  const { cards, wallet, ctx, owned, pct, cpp } = useToolCtx();
  const today = useToday();
  const [noFee, setNoFee] = useLocal('perkpilot.addnext.nofee', false);
  const [withBonus, setWithBonus] = useLocal('perkpilot.addnext.bonus', false);
  const { spend } = spendOrDefault(wallet.spendProfile);
  const presetName = PRESETS.find(p => p.id === matchingPreset(spend))?.label;
  const ranked = useMemo(() => rankAddNext(cards, owned, spend, today, ctx, pct, cpp)
    .filter(r => !noFee || r.card.annualFeeUsd === 0)
    .sort((a, b) => (withBonus ? b.yearOne - a.yearOne : b.marginal - a.marginal)), [cards, owned, spend, today, ctx, pct, noFee, withBonus]); // eslint-disable-line react-hooks/exhaustive-deps
  const top = ranked.slice(0, 6);
  const best = top[0];
  const amount = (r: typeof best) => (withBonus ? r.yearOne : r.marginal);
  const copper = palette.dark.copper;
  return (
    <Page>
      <PageHeader title="Which card should I get next?" what="We look at the cards you have and what you spend. Then we show which new card would add the most money for you each year." />
      <Flex vertical gap={16}>
        <Flex vertical gap={8}>
          <Typography.Text type="secondary">
            Using {presetName ? <><strong>{presetName}</strong> spending</> : 'your spending'}. <Link to="/planner">Change what you spend</Link>.
            {!owned.length && ' You haven’t added any cards yet, so each card is shown on its own.'}
          </Typography.Text>
          <Flex gap={8} wrap role="group" aria-label="Show">
            <Chip on={noFee} onClick={() => setNoFee(!noFee)}>Only cards with no yearly fee</Chip>
            <Chip on={withBonus} onClick={() => setWithBonus(!withBonus)}>Count the welcome bonus (first year)</Chip>
          </Flex>
        </Flex>
        {!best ? <Alert type="warning" showIcon role="status" title="No cards match. Try turning off “Only cards with no yearly fee”." /> : <>
          <ToolResult aria-labelledby="an-best">
            <Row gutter={[16, 12]} align="middle">
              <Col xs={24} sm={9}><CardArt card={best.card} size="fluid" /></Col>
              <Col xs={24} sm={15}>
                <Flex vertical gap={4} align="flex-start">
                  <Typography.Text style={{ color: copper }} strong>Best next card for you:</Typography.Text>
                  <Typography.Title level={2} id="an-best" className="serif" style={{ margin: 0, fontSize: 26 }}>{shortName(best.card)}</Typography.Title>
                  <Typography.Text>{amount(best) > 0
                    ? <>About <strong style={{ color: copper, fontSize: 18 }} data-testid="marginal">{dollars(amount(best))}</strong> more for you each year{withBonus ? ' (first year)' : ''}.</>
                    : <>None of these would add much for you. Your cards already do a great job!</>}</Typography.Text>
                  {best.categoriesWon.length > 0 && <Typography.Text>Best for: {best.categoriesWon.map(c => tileFor(c)?.words ?? c).join(', ')}.</Typography.Text>}
                  <LinkButton to={`/card/${best.card.id}`} icon={<ArrowRight size={16} aria-hidden="true" />} iconPlacement="end" style={{ marginTop: 8 }}>See the {shortName(best.card)}</LinkButton>
                </Flex>
              </Col>
            </Row>
          </ToolResult>
          <Block title="Other good choices">
            <List aria-label="Other cards" dataSource={top.slice(1)} renderItem={r => (
              <List.Item key={r.card.id} extra={<Flex vertical align="flex-end"><Tag color={amount(r) > 0 ? 'success' : 'default'} variant="filled" style={{ margin: 0 }}>{amount(r) > 0 ? `+${dollars(amount(r))}` : '$0'}</Tag><Typography.Text type="secondary" style={{ fontSize: 12 }}>a year</Typography.Text></Flex>}>
                <List.Item.Meta avatar={<CardArt card={r.card} size="sm" />}
                  title={<Link to={`/card/${r.card.id}`}>{shortName(r.card)}</Link>}
                  description={`${r.card.annualFeeUsd ? `Yearly fee ${dollars(r.card.annualFeeUsd)}` : 'No yearly fee'}${r.card.signupBonus ? ` · Welcome bonus ${bonusWords(r.card.signupBonus)}` : ''}`} />
              </List.Item>
            )} />
          </Block>
          <Collapse items={[{ key: 'h', label: 'How we figured this out', children: <Flex vertical gap={8}>
            <p style={{ margin: 0 }}>{best.reason}</p>
            {best.card.signupBonus && <p style={{ margin: 0 }}>Welcome bonus: {bonusWords(best.card.signupBonus)} after you spend {dollars(best.card.signupBonus.spendUsd)} in {best.card.signupBonus.months} months (worth about {dollars(best.bonusValue)}). Offers change — check the bank’s website.</p>}
            {best.card.applicationRules.length > 0 && <p style={{ margin: 0 }}>Bank rules: {best.card.applicationRules.join('; ')}.</p>}
            <p style={{ margin: 0 }}>This is just information. We don’t get paid by any bank, and this isn’t advice to apply.</p>
          </Flex> }]} />
        </>}
      </Flex>
    </Page>
  );
}
