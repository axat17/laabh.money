import { Link } from 'react-router-dom';
import { Button, Col, Collapse, Flex, List, Row, Typography } from 'antd';
import { ArrowRight, Banknote, Gift, Receipt } from 'lucide-react';
import { NoCardsYet } from '../../components/ui';
import { Chip, LinkButton, Page } from '../../components/common';
import { Block, PageHeader, TileIcon } from '../../components/blocks';
import { CardArt } from '../../components/CardArt';
import { categoryIcon } from '../../components/icons';
import { CATEGORY_TILES, shortName, tileFor } from '../../lib/plain';
import { PRESETS, planSpend } from '../../lib/tools/planner';
import { matchingPreset, spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { palette } from '../../theme/palette';
import { dollars, PRESET_ICON, Stepper, ToolResult, useToolCtx } from './shared';

const ROWS = [...CATEGORY_TILES.filter(t => t.id !== 'other'), tileFor('entertainment')!, CATEGORY_TILES.find(t => t.id === 'other')!];
export const USE_CHOICES = [[100, 'All of it'], [70, 'Most of it'], [50, 'About half'], [0, 'None']] as const;

export default function PlannerPage() {
  const { wallet, actions, ctx, owned, pct } = useToolCtx();
  const today = useToday();
  const { spend, isDefault } = spendOrDefault(wallet.spendProfile);
  const preset = matchingPreset(spend);
  const plan = planSpend(owned, spend, today, ctx, pct);
  const set = (id: string, v: number) => actions.setSpend({ ...spend, [id]: v });
  const total = Object.values(spend).reduce((s, v) => s + (v > 0 ? v : 0), 0);
  const presetName = PRESETS.find(p => p.id === preset)?.label;
  const copper = palette.dark.copper;
  const header = <PageHeader title="Find my best card combo" what="Tell us roughly what you spend each month. We’ll show which of your cards to use for each thing, and how much you get back." />;
  if (!owned.length) return <Page>{header}<NoCardsYet why="Add your cards first. Then we’ll show what they can earn you." /></Page>;
  return (
    <Page>
      {header}
      <Flex vertical gap={16}>
        <ToolResult aria-live="polite" aria-labelledby="plan-big">
          <Typography.Text style={{ color: copper }} strong>{presetName ? <>Based on {presetName} spending</> : <>Based on your spending</>} · about {dollars(total)} a month</Typography.Text>
          <Typography.Title level={2} id="plan-big" className="serif" style={{ fontSize: 24, margin: '4px 0 0' }}>With your cards you’d get about <span style={{ color: copper }} data-testid="plan-gross">{dollars(plan.gross)}</span> back a year.</Typography.Title>
          {isDefault && <Typography.Text>Change the numbers below to match yours.</Typography.Text>}
        </ToolResult>

        <Row gutter={[16, 16]}>
          <Col xs={24} lg={12}>
            <Block title="Which card to use for each thing" description="Tap a card to see all it gives you.">
              <List dataSource={plan.rows} renderItem={r => {
                const t = tileFor(r.category);
                return (
                  <List.Item key={r.category} extra={<CardArt card={r.card} size="sm" />}>
                    <List.Item.Meta avatar={<TileIcon icon={categoryIcon(r.category)} size={32} />}
                      title={<>{t?.label ?? r.category}: use your <Link to={`/card/${r.card.id}`}>{shortName(r.card)}</Link></>}
                      description={<>{dollars(r.monthly)} a month → about <strong>{dollars(r.annual)}</strong> back a year</>} />
                  </List.Item>
                );
              }} />
            </Block>
          </Col>
          <Col xs={24} lg={12}>
            <Block title="What about yearly fees and free money?" description="Some cards cost money each year, but also give you free money. How much of that free money do you really use?">
              <Flex vertical gap={8}>
                <Flex gap={8} wrap role="group" aria-label="How much free money you use">
                  {USE_CHOICES.map(([v, l]) => <Chip key={v} on={pct === v} onClick={() => actions.setSettings({ creditUsagePct: v })}>{l}</Chip>)}
                </Flex>
                <List dataSource={[
                  { k: 'g', icon: Banknote, label: 'Money back from shopping', value: dollars(plan.gross) },
                  { k: 'c', icon: Gift, label: 'Free money you’d use', value: `+ ${dollars(plan.credits)}` },
                  { k: 'f', icon: Receipt, label: 'Yearly fees', value: `− ${dollars(plan.fees)}` },
                  { k: 't', label: 'All together, each year', value: plan.net >= 0 ? `about ${dollars(plan.net)} for you` : `fees cost about ${dollars(-plan.net)} more` },
                ]} renderItem={r => (
                  <List.Item key={r.k} extra={<strong data-testid={r.k === 't' ? 'plan-net' : undefined}>{r.value}</strong>}>
                    {r.icon ? <Flex gap={8} align="center"><TileIcon icon={r.icon} size={28} />{r.label}</Flex> : <strong>{r.label}</strong>}
                  </List.Item>
                )} />
              </Flex>
            </Block>
          </Col>
        </Row>

        <Block title="What do you spend?" description="Pick the one most like you, then change any number. We save it on this device.">
          <Flex vertical gap={12}>
            <Row gutter={[8, 8]} role="group" aria-label="Pick a starting point">
              {PRESETS.map(p => {
                const Icon = PRESET_ICON[p.id];
                return <Col key={p.id} xs={12} md={6}><Button block aria-pressed={preset === p.id} color={preset === p.id ? 'primary' : 'default'} variant="outlined" onClick={() => actions.setSpend(p.spend)} icon={Icon && <Icon size={16} aria-hidden="true" />}>{p.label}</Button></Col>;
              })}
            </Row>
            <Flex vertical gap={8}>
              {ROWS.map(t => <Stepper key={t.id} name={t.label} label={t.label} icon={<TileIcon icon={categoryIcon(t.id)} size={28} />} value={spend[t.id] ?? 0} onChange={v => set(t.id, v)} suffix="per month" />)}
            </Flex>
          </Flex>
        </Block>

        <Collapse items={[{ key: 'h', label: 'How we figured this out', children: <Flex vertical gap={8}>
          <p style={{ margin: 0 }}>For each kind of shopping we pick the card that gives you the most back, and count it for a whole year.</p>
          <p style={{ margin: 0 }}>Some bonuses stop after you spend a certain amount, and some change every 3 months. We count those too.</p>
          <p style={{ margin: 0 }}>Points are counted at a careful dollar value. These are guesses — your bank decides the real numbers.</p>
        </Flex> }]} />

        <div><LinkButton to="/add-next" icon={<ArrowRight size={16} aria-hidden="true" />} iconPlacement="end">Which card should I get next?</LinkButton></div>
      </Flex>
    </Page>
  );
}
