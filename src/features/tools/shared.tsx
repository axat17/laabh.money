import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { Button, Card, Col, Flex, Input, Row, Space, Typography } from '../../components/kit';
import { BedDouble, CalendarPlus, GraduationCap, Globe, House, Minus, Plane, Plus, Search, ShoppingBag, ShoppingCart, Users, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import { AnswerPanel } from '../../components/blocks';
import { CardArt } from '../../components/CardArt';
import { POPULAR_IDS } from '../../components/CardChooser';
import { useOwnedCards, useValuationCtx } from '../../components/walletUi';
import { useData } from '../../lib/data';
import { cppFor } from '../../lib/earn';
import { downloadText } from '../../lib/format';
import { buildIcs, type IcsEvent } from '../../lib/ics';
import { shortName } from '../../lib/plain';
import type { Card as CardT } from '../../lib/schema';
import { searchCards } from '../../lib/search';
import { stepValue, parseAmount } from '../../lib/tools/words';
import { useWallet } from '../../lib/useWallet';

/** Everything a tools page usually needs. Ranking is always by dollar value. */
export function useToolCtx() {
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const ctx = useValuationCtx();
  const owned = useOwnedCards();
  const cpp = (c: CardT) => cppFor(c, ctx);
  return { cards, wallet, actions, ctx, owned, cpp, pct: wallet.settings.creditUsagePct };
}

/** Icons for the planner's "Pick a starting point" and the trip picker (data keeps emoji; the UI uses line icons). */
export const PRESET_ICON: Record<string, LucideIcon> = { family: Users, student: GraduationCap, traveler: Plane, remote: House };
export const TRIP_ICON: Record<string, LucideIcon> = { flights: Plane, hotels: BedDouble, foreign: Globe, dining: UtensilsCrossed, big: ShoppingBag, groceries: ShoppingCart };

/** The big answer at the top of a tools page: the screen's one teal panel. */
export function ToolResult({ children, label, ...rest }: { children: ReactNode; label?: string; 'aria-labelledby'?: string; 'aria-live'?: 'polite' }) {
  return <AnswerPanel label={label} {...rest}>{children}</AnswerPanel>;
}

/** − [ $ 300 ] + : buttons step the number, typing works too (a joined Button, Input, Button). */
export function Stepper({ label, name: nameProp, value, onChange, step = 25, prefix = '$', suffix, icon }: {
  label: ReactNode; name?: string; value: number; onChange: (v: number) => void; step?: number; prefix?: string; suffix?: string; icon?: ReactNode;
}) {
  const id = useId();
  const [text, setText] = useState(String(value || 0));
  useEffect(() => { setText(t => (parseAmount(t) === value ? t : String(value || 0))); }, [value]);
  const name = nameProp ?? (typeof label === 'string' ? label : 'this');
  return (
    <Flex vertical gap={4}>
      <label htmlFor={id}><Flex gap={8} align="center">{icon}<Typography.Text strong>{label}</Typography.Text></Flex></label>
      <Flex align="center" gap={8} wrap>
        <Space.Compact>
          <Button aria-label={`Less for ${name}`} onClick={() => onChange(stepValue(value, -step))} icon={<Minus size={16} aria-hidden="true" />} />
          <Input id={id} prefix={prefix || undefined} inputMode="numeric" value={text} style={{ width: 120, textAlign: 'center' }} aria-describedby={suffix ? `${id}-s` : undefined}
            onChange={e => { setText(e.target.value); onChange(parseAmount(e.target.value)); }} onFocus={e => e.target.select()} onBlur={() => setText(String(value || 0))} />
          <Button aria-label={`More for ${name}`} onClick={() => onChange(stepValue(value, step))} icon={<Plus size={16} aria-hidden="true" />} />
        </Space.Compact>
        {suffix && <Typography.Text type="secondary" id={`${id}-s`}>{suffix}</Typography.Text>}
      </Flex>
    </Flex>
  );
}

/** "Add reminders to my calendar" (downloads a calendar file). */
export function CalendarButton({ events, name, file }: { events: IcsEvent[]; name: string; file: string }) {
  const { wallet } = useWallet();
  if (!events.length) return null;
  return (
    <Card>
      <Flex justify="space-between" align="center" gap={12} wrap>
        <div><Typography.Text strong>Get a reminder</Typography.Text><br /><Typography.Text type="secondary">Your phone or computer will remind you before it’s too late.</Typography.Text></div>
        <Button icon={<CalendarPlus size={16} aria-hidden="true" />} onClick={() => downloadText(file, buildIcs(events, { leadDays: wallet.settings.leadDays, now: new Date(), calName: name }), 'text/calendar')}>
          Add reminders to my calendar
        </Button>
      </Flex>
    </Card>
  );
}

/** Pick a card by its picture: search box + your cards + popular cards. */
export function CardPicker({ label, onPick, exclude = [] }: { label: string; onPick: (c: CardT) => void; exclude?: string[] }) {
  const { cards } = useData();
  const owned = useOwnedCards();
  const [q, setQ] = useState('');
  const id = useId();
  const list = useMemo(() => {
    const base = q.trim() ? searchCards(cards, q) : [...owned, ...POPULAR_IDS.map(i => cards.find(c => c.id === i)).filter((c): c is CardT => !!c)];
    return [...new Map(base.filter(c => !exclude.includes(c.id)).map(c => [c.id, c])).values()].slice(0, q.trim() ? 6 : 8);
  }, [cards, owned, q, exclude]);
  return (
    <Flex vertical gap={8}>
      <label htmlFor={id}><Typography.Text strong>{label}</Typography.Text></label>
      <Input id={id} allowClear prefix={<Search size={16} aria-hidden="true" />} placeholder="Like Amex Gold" value={q} onChange={e => setQ(e.target.value)} autoComplete="off" />
      <Row gutter={[12, 12]} role="list" aria-label={q.trim() ? 'Matching cards' : 'Cards to pick from'}>
        {list.map(c => (
          <Col key={c.id} xs={12} sm={8} md={6} role="listitem">
            <Button block onClick={() => { onPick(c); setQ(''); }} style={{ height: 'auto', padding: 6, display: 'block', whiteSpace: 'normal', textAlign: 'left' }}>
              <CardArt card={c} /><Typography.Text strong style={{ fontSize: 13, display: 'block', marginTop: 6 }}>{shortName(c)}</Typography.Text>
            </Button>
          </Col>
        ))}
        {!list.length && <Col span={24}><Typography.Text type="secondary">No card with that name. Try a shorter word, like “Gold”.</Typography.Text></Col>}
      </Row>
    </Flex>
  );
}

/** Tiny persisted UI state (not part of My cards) for inputs the saved data has no slot for. */
export function useLocal<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => { try { const t = localStorage.getItem(key); return t ? (JSON.parse(t) as T) : init; } catch { return init; } });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ } }, [key, v]);
  return [v, setV];
}

/** Round dollars for big sentences: "$1,234". */
export const dollars = (n: number) => `$${Math.round(Math.max(0, n)).toLocaleString('en-US')}`;
