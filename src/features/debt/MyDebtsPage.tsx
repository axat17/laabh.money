import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Divider, Flex, List, Tag, Typography } from '../../components/kit';
import { CalendarPlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { LinkButton, Page, useToast } from '../../components/common';
import { EmptyBlock, PageHeader } from '../../components/blocks';
import { debtEvents } from '../../lib/debt/reminders';
import { buildIcs } from '../../lib/ics';
import { downloadText } from '../../lib/format';
import { money, pct } from '../../lib/debt/money';
import { totals } from '../../lib/debt/summary';
import { DEBT_TYPE_LABEL, MAX_DEBTS, type Debt } from '../../lib/debt/types';
import { overallUtilization, utilization } from '../../lib/debt/utilization';
import { useNotifications } from '../../lib/native/useNotifications';
import { useWallet } from '../../lib/useWallet';
import { DebtSheet } from './DebtSheet';
import { Big, Gauge, WhatsThis } from './shared';

export default function MyDebtsPage() {
  const { wallet, actions } = useWallet();
  const toast = useToast();
  const { supported, enable } = useNotifications();
  const debts = wallet.debts ?? [];
  const [editing, setEditing] = useState<Debt | null>(null);
  const [open, setOpen] = useState(false);
  const t = useMemo(() => totals(debts), [debts]);
  const overall = useMemo(() => overallUtilization(debts), [debts]);
  const add = () => { setEditing(null); setOpen(true); };
  const save = (d: Debt) => { actions.upsertDebt(d); setOpen(false); toast({ text: editing ? 'Saved.' : `Added ${d.name}.`, tone: 'success' }); };
  const remove = (d: Debt) => { actions.removeDebt(d.id); toast({ text: `Removed ${d.name}.`, ms: 10000, action: { label: 'Undo', onClick: () => actions.upsertDebt(d) } }); };
  const reminders = debts.some(d => d.remind && d.dueDay);
  const calendar = () => downloadText('perkpilot-debt-reminders.ics', buildIcs(debtEvents(debts, new Date()), { leadDays: [2], now: new Date(), calName: 'PerkPilot payment reminders' }), 'text/calendar');

  return (
    <Page narrow className="debt-page">
      <PageHeader title="My debts" what="Type in what you owe. It stays on this device. We never connect to a bank." />
      {debts.length === 0 ? (
        <EmptyBlock title="Nothing here yet" action={<Button type="primary" size="large" icon={<Plus size={16} aria-hidden="true" />} onClick={add}>Add what you owe</Button>}>
          Add a card or loan to see the best way to pay it off.
        </EmptyBlock>
      ) : (
        <>
          <Card className="debt-card" styles={{ body: { padding: 24 } }} aria-label="Totals">
            <Flex vertical gap={16}>
              <Big size="hero" label="You owe" value={money(t.owed)} />
              <Typography.Text type="secondary" className="debt-label debt-num" aria-live="polite">
                Smallest payments {money(t.minimums)}/month · average rate {pct(t.avgRatePct)} <WhatsThis slug="apr-vs-interest-rate" />
              </Typography.Text>
              {overall && (
                <Flex vertical gap={8}>
                  <Flex justify="space-between" align="center"><Typography.Text strong>Cards are {Math.round(overall.pct)}% full</Typography.Text><Typography.Text type="secondary">{overall.label}</Typography.Text></Flex>
                  <Gauge pct={overall.pct} band={overall.band} label="All cards together, share of the limit used" />
                  <Typography.Text type="secondary" className="debt-small">{overall.note} <WhatsThis slug="credit-utilization" /></Typography.Text>
                </Flex>
              )}
              <LinkButton to="/payoff" type="primary" size="large" block>See my payoff plan</LinkButton>
            </Flex>
          </Card>
          <Card className="debt-card" styles={{ body: { padding: '8px 24px' } }}>
            <List dataSource={debts} aria-label="My debts" renderItem={d => {
              const u = d.type === 'card' && d.limit ? utilization(d.balance, d.limit) : null;
              return (
                <List.Item style={{ paddingBlock: 24 }}>
                  <Flex vertical gap={8} style={{ width: '100%' }}>
                    <Flex justify="space-between" align="flex-start" gap={16}>
                      <Flex vertical gap={4} style={{ minWidth: 0 }}>
                        <Typography.Text strong className="debt-label">{d.name} <Tag bordered={false} style={{ marginInlineStart: 8 }}>{DEBT_TYPE_LABEL[d.type]}</Tag></Typography.Text>
                        <Typography.Text type="secondary" className="debt-num">{pct(d.aprPct, 2)} a year · smallest payment {money(d.minPayment)}/month{d.dueDay ? ` · due the ${d.dueDay}${ord(d.dueDay)}` : ''}</Typography.Text>
                      </Flex>
                      <p className="debt-mid" aria-label={`Owed ${money(d.balance)}`}>{money(d.balance)}</p>
                    </Flex>
                    {u && <Flex vertical gap={4}><Gauge pct={u.pct} band={u.band} label={`${d.name}, share of the limit used`} /><Typography.Text type="secondary" className="debt-small">{Math.round(u.pct)}% of your {money(d.limit!)} limit · {u.label}</Typography.Text></Flex>}
                    <Flex gap={8}>
                      <Button className="debt-tap" icon={<Pencil size={16} aria-hidden="true" />} onClick={() => { setEditing(d); setOpen(true); }} aria-label={`Edit ${d.name}`}>Edit</Button>
                      <Button className="debt-tap" danger icon={<Trash2 size={16} aria-hidden="true" />} onClick={() => remove(d)} aria-label={`Remove ${d.name}`}>Remove</Button>
                    </Flex>
                  </Flex>
                </List.Item>
              );
            }} />
          </Card>
          <Flex vertical gap={8} align="flex-start">
            <Button size="large" icon={<Plus size={16} aria-hidden="true" />} onClick={add} disabled={debts.length >= MAX_DEBTS}>Add what you owe</Button>
            {reminders && !supported && <Button type="link" icon={<CalendarPlus size={16} aria-hidden="true" />} onClick={calendar}>Add payment reminders to my calendar</Button>}
          </Flex>
        </>
      )}
      <Divider style={{ margin: '8px 0' }} />
      <Typography.Text type="secondary" className="debt-small">These numbers are typed in by you and stay on this device. They are not shared or saved on our servers. <Link to="/learn">Learn how interest works</Link></Typography.Text>
      <DebtSheet open={open} debt={editing} onClose={() => setOpen(false)} onSave={save} onRemindOn={supported ? () => { void enable(); } : undefined} />
    </Page>
  );
}
const ord = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
