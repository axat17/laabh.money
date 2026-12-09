import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AutoComplete, Button, Col, Flex, Input, Row, Tag, Typography } from 'antd';
import { Check, Plus, Search } from 'lucide-react';
import { Chip, useToast } from './common';
import { CardArt, PictureNote } from './CardArt';
import { TellUs } from './Feedback';
import { useData } from '../lib/data';
import { shortName } from '../lib/plain';
import type { Card } from '../lib/schema';
import { searchCards } from '../lib/search';
import { useWallet } from '../lib/useWallet';

export const POPULAR_IDS = [
  'amex-gold', 'amex-platinum', 'chase-sapphire-preferred', 'chase-freedom-unlimited', 'chase-sapphire-reserve', 'chase-freedom-flex',
  'capital-one-venture-x', 'capital-one-savorone', 'citi-double-cash', 'discover-it-cash-back', 'wells-fargo-active-cash', 'apple-card',
];
export const BANKS = [['Amex', 'American Express'], ['Chase', 'Chase'], ['Capital One', 'Capital One'], ['Citi', 'Citi'], ['Discover', 'Discover'], ['Wells Fargo', 'Wells Fargo'], ['Bank of America', 'Bank of America'], ['Other', '']] as const;
const KNOWN = BANKS.map(b => b[1]).filter(Boolean) as string[];

/** Add/remove a card with a toast + Undo. */
export function useToggleCard() {
  const { wallet, actions } = useWallet();
  const toast = useToast();
  return useCallback((c: Card) => {
    if (wallet.cardIds.includes(c.id)) {
      const before = wallet;
      actions.removeCard(c.id);
      toast({ text: `Removed ${shortName(c)}`, action: { label: 'Undo', onClick: () => actions.replace(before) } });
    } else {
      actions.addCard(c.id);
      toast({ text: `Added ${shortName(c)}`, tone: 'success', action: { label: 'Undo', onClick: () => actions.removeCard(c.id) } });
    }
  }, [wallet, actions, toast]);
}

/** "Which cards do you have?": an antd AutoComplete over all cards (virtual list). Enter adds the first match; picking toggles. */
export function CardSearch({ label = 'Which cards do you have?', hideLabel = false }: { label?: string; hideLabel?: boolean }) {
  const { cards } = useData();
  const { wallet } = useWallet();
  const toggle = useToggleCard();
  const [text, setText] = useState('');
  const found = useMemo(() => (text.trim() ? searchCards(cards, text).slice(0, 80) : []), [cards, text]);
  const options = useMemo(() => found.map(c => {
    const on = wallet.cardIds.includes(c.id);
    return {
      value: c.id, card: c,
      label: (
        <Flex align="center" gap={12}>
          <CardArt card={c} size="sm" />
          <Flex vertical style={{ flex: 1, minWidth: 0 }}><Typography.Text strong ellipsis>{c.name}</Typography.Text><Typography.Text type="secondary" ellipsis>{c.issuer}</Typography.Text></Flex>
          {on ? <Tag color="success" icon={<Check size={12} aria-hidden="true" />} style={{ margin: 0 }}>Added</Tag> : <Tag icon={<Plus size={12} aria-hidden="true" />} style={{ margin: 0 }}>Add</Tag>}
        </Flex>
      ),
    };
  }), [found, wallet.cardIds]);
  return (
    <Flex vertical gap={4}>
      <label htmlFor="card-search" className={hideLabel ? 'sr-only' : undefined}><Typography.Text strong>{label}</Typography.Text></label>
      <AutoComplete id="card-search" value={text} options={options} popupMatchSelectWidth listHeight={320} style={{ width: '100%' }}
        onSearch={setText} onChange={v => { if (!v) setText(''); }}
        onSelect={id => { const c = found.find(x => x.id === id); setText(''); if (c) toggle(c); }}
        notFoundContent={text.trim() ? 'No card with that name. Try the bank name, like “Chase”.' : null}>
        <Input prefix={<Search size={16} aria-hidden="true" />} placeholder="Like Amex Gold" allowClear autoComplete="off" spellCheck={false} aria-describedby="card-search-help" />
      </AutoComplete>
      <Typography.Text type="secondary" id="card-search-help">Pick from the list as you type. Press Enter to add the first one.</Typography.Text>
      <span className="sr-only" role="status" aria-live="polite">{text.trim() ? (found.length === 1 ? '1 card found' : `${found.length} cards found`) : ''}</span>
    </Flex>
  );
}

/** Popular card pictures with bank filter chips. Tapping a picture adds it (or removes it again). */
export function PopularCards() {
  const { cards } = useData();
  const { wallet } = useWallet();
  const toggle = useToggleCard();
  const [bank, setBank] = useState<string | null>(null);
  const grid = useMemo(() => {
    if (bank === null) return POPULAR_IDS.map(i => cards.find(c => c.id === i)).filter((c): c is Card => !!c);
    return cards.filter(c => bank === '' ? !KNOWN.includes(c.issuer) : c.issuer === bank);
  }, [cards, bank]);
  return (
    <Flex vertical gap={12} component="section" aria-label="Popular cards">
      <div>
        <Typography.Title level={2} style={{ margin: 0 }}>{bank === null ? 'Popular cards' : `${BANKS.find(b => b[1] === bank)?.[0]} cards`}</Typography.Title>
        <Typography.Text type="secondary">Tap the ones you have.</Typography.Text>
      </div>
      <Flex wrap gap={8} role="group" aria-label="Show cards from a bank">
        <Chip on={bank === null} onClick={() => setBank(null)}>Popular</Chip>
        {BANKS.map(([l, issuer]) => <Chip key={l} on={bank === issuer} onClick={() => setBank(issuer)}>{l}</Chip>)}
      </Flex>
      <Row gutter={[12, 12]}>
        {grid.map(c => {
          const on = wallet.cardIds.includes(c.id);
          return (
            <Col key={c.id} xs={12} sm={8} md={6} xl={4}>
              <Button block aria-pressed={on} onClick={() => toggle(c)} color={on ? 'primary' : 'default'} variant={on ? 'outlined' : 'text'}
                style={{ height: 'auto', padding: 6, display: 'block', whiteSpace: 'normal', textAlign: 'left' }}>
                <CardArt card={c} />
                <Flex justify="space-between" align="center" gap={4} style={{ marginTop: 6 }}>
                  <Typography.Text strong style={{ fontSize: 13 }}>{shortName(c)}</Typography.Text>
                  {on && <Check size={16} aria-hidden="true" />}
                </Flex>
                {shortName(c) !== c.name && <span className="sr-only"> ({c.name})</span>}
              </Button>
            </Col>
          );
        })}
      </Row>
      <PictureNote>{' '}<Link to="/more">Pictures off?</Link></PictureNote>
    </Flex>
  );
}

/** Search + popular pictures + bank chips (used on the first visit and on "Add cards"). */
export function CardChooser() {
  return (
    <Flex vertical gap={16}>
      <CardSearch />
      <PopularCards />
      <Typography.Text type="secondary"><TellUs kind="missing-card" context="add cards">Can’t find your card? Tell us</TellUs></Typography.Text>
    </Flex>
  );
}
