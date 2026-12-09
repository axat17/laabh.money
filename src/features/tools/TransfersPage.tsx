import { useId, useState } from 'react';
import { Alert, Col, Collapse, Flex, Input, List, Row, Typography } from '../../components/kit';
import { BedDouble, Plane, Search } from 'lucide-react';
import { NoCardsYet } from '../../components/walletUi';
import { Chip, Page } from '../../components/common';
import { Block, PageHeader, TileIcon } from '../../components/blocks';
import { useData } from '../../lib/data';
import { plainify, shortName } from '../../lib/plain';
import { norm } from '../../lib/search';
import { pointsName, ratioWords } from '../../lib/tools/words';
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
  if (!owned.length && !mine.size) return <Page>{header('Some bank points can be moved to airlines and hotels.')}<NoCardsYet why="Add your cards first. Then we’ll show where your points can go." /></Page>;
  return (
    <Page>
      {header('Some bank points can be moved to airlines and hotels. Sometimes that makes them worth a lot more.')}
      <Flex vertical gap={16}>
        {!myList.length && <Alert type="info" showIcon role="status" title="Your cards’ points can’t be moved to airlines or hotels. That’s fine — they’re simple to use as they are! Below is what other banks’ points can do." />}
        <Block>
          <Flex vertical gap={12}>
            <Flex vertical gap={4}>
              <label htmlFor={id}>Which airline or hotel do you like?</label>
              <Input id={id} type="search" allowClear prefix={<Search size={16} aria-hidden="true" />} placeholder="Like Delta, United or Hyatt" value={q} onChange={e => setQ(e.target.value)} autoComplete="off" />
            </Flex>
            <Flex gap={8} wrap role="group" aria-label="Show">
              {([['all', 'Everything'], ['airline', 'Airlines'], ['hotel', 'Hotels']] as const).map(([t, l]) => <Chip key={t} on={type === t} onClick={() => setType(t)}
                icon={t === 'airline' ? <Plane size={14} aria-hidden="true" /> : t === 'hotel' ? <BedDouble size={14} aria-hidden="true" /> : undefined}>{l}</Chip>)}
              {myList.length > 0 && <Chip on={all} onClick={() => setAll(!all)}>Show other banks too</Chip>}
            </Flex>
          </Flex>
        </Block>
        <Alert type="warning" showIcon title="Moving points can’t be undone. Only move them when you’re ready to book." />
        <Row gutter={[16, 16]}>
          {list.map(c => {
            const ps = c.partners.filter(p => match(p.name, p.type));
            const cardsHere = owned.filter(o => o.currencyId === c.id);
            return (
              <Col key={c.id} xs={24} lg={12}>
                <Block aria-labelledby={`t-${c.id}`}>
                  <Typography.Title level={3} id={`t-${c.id}`} style={{ fontSize: 16, margin: 0 }}>{showingAll && !mine.has(c.id) ? '' : 'Your '}{pointsName(c)} can go to:</Typography.Title>
                  {cardsHere.length > 0 && <Typography.Text type="secondary">From your {cardsHere.map(shortName).join(', ')}</Typography.Text>}
                  {!ps.length ? <Typography.Paragraph type="secondary" style={{ margin: '8px 0 0' }}>None that match.</Typography.Paragraph> : (
                    <List aria-label={`${pointsName(c)} partners`} dataSource={ps} renderItem={p => (
                      <List.Item key={p.name}>
                        <List.Item.Meta avatar={<TileIcon icon={p.type === 'airline' ? Plane : BedDouble} size={32} />} title={p.name}
                          description={`${ratioWords(p.ratio, pointsName(c), p.type)}${p.note ? `. ${plainify(p.note)}` : ''}`} />
                      </List.Item>
                    )} />
                  )}
                  {c.redemptionTips.length > 0 && <Collapse size="small" items={[{ key: 't', label: `Tips for ${pointsName(c)}`, children: <>
                    <Typography.Text type="secondary">The bank calls these “{c.name}”.</Typography.Text>
                    <ul>{c.redemptionTips.map(t => <li key={t}>{t}</li>)}</ul></> }]} />}
                </Block>
              </Col>
            );
          })}
        </Row>
      </Flex>
    </Page>
  );
}
