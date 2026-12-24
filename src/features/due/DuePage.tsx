import { useCallback, useMemo, useState } from 'react';
import { Alert, Box, Button, List, ListButton, ListItem, Progress, Stack, Text } from '../../ui';
import { CalendarAddIcon } from '../../ui/icons';
import { CardLogo } from '../../components/CardLogo';
import { Details, EmptyState, Page, PageHeader } from '../../components/common';
import { useOwnedCards } from '../../components/walletUi';
import { prettyDate } from '../../lib/dates';
import { bandOf, daysUntil, dueText, hasAny, nextOccurrence, sortByDue, summarize, utilizationPct, type Band } from '../../lib/due/calc';
import { dueEvents } from '../../lib/due/events';
import { readDue, writeDue } from '../../lib/due/store';
import type { DueDetails, DueState } from '../../lib/due/types';
import { downloadText, usd } from '../../lib/format';
import { buildIcs } from '../../lib/ics';
import { shortName } from '../../lib/plain';
import { useToday } from '../../lib/useToday';
import { DueDialog } from './DueDialog';

const cash = (cents: number) => usd(cents / 100, cents % 100 ? 2 : 0);
const COLOR = { good: 'success', okay: 'warning', high: 'error' } as const;
const TEXT = { good: 'success.main', okay: 'warning.main', high: 'error.main' } as const;

function Bar({ pct, band, label }: { pct: number; band: Band; label: string }) {
  return <Progress value={Math.min(100, Math.max(0, pct))} color={COLOR[band]} aria-label={label} style={{ height: 6 }} />;
}

export default function DuePage() {
  const today = useToday();
  const owned = useOwnedCards();
  const [state, setState] = useState<DueState>(() => readDue());
  const [saved, setSaved] = useState(true);
  const [editId, setEditId] = useState<string | null>(null);
  const commit = useCallback((next: DueState) => { setState(next); setSaved(writeDue(next)); }, []);
  const rows = useMemo(() => sortByDue(owned, c => state.cards[c.id]?.dueDay, today), [owned, state, today]);
  const sum = useMemo(() => summarize(owned.map(c => state.cards[c.id]).filter((d): d is DueDetails => !!d)), [owned, state]);
  const editing = owned.find(c => c.id === editId) ?? null;
  const anyDue = owned.some(c => state.cards[c.id]?.dueDay);
  const calendar = () => downloadText('perkpilot-card-due-dates.ics', buildIcs(dueEvents(state, owned.map(c => ({ id: c.id, name: shortName(c) })), today), { leadDays: [3], now: new Date(), calName: 'PerkPilot card due dates' }), 'text/calendar');
  const setCard = (id: string, d: DueDetails | null) => {
    const cards = { ...state.cards }; if (d && hasAny(d)) cards[id] = d; else delete cards[id];
    commit({ v: 1, cards }); setEditId(null);
  };

  const header = <PageHeader title="Due dates" what="See when each card needs paying and how much of your limit you use. It stays on this device." />;
  if (owned.length === 0) return <Page narrow>{header}<EmptyState title="No cards yet" action={<Button variant="contained" to="/add">Add my cards</Button>}>Add the cards you have, then come back to track their due dates.</EmptyState></Page>;

  return (
    <Page narrow>
      {header}
      {!saved && <Alert severity="warning">Your browser would not save this. Your changes will be gone when you close the page.</Alert>}
      {sum && (
        <Box data-testid="due-summary" style={{ padding: 16 }}>
          <Text color="secondary">Across your cards you use</Text>
          <Text component="p" style={{ fontWeight: 700, color: TEXT[bandOf(sum.pct)] }}>{sum.pct}% of your limits</Text>
          <Text color="secondary" style={{ marginBottom: 8 }}>{cash(sum.balanceCents)} of {cash(sum.limitCents)}</Text>
          <Bar pct={sum.pct} band={bandOf(sum.pct)} label={`${sum.pct}% of all limits used`} />
        </Box>
      )}
      <List aria-label="Your cards" style={{ overflow: 'hidden' }}>
        {rows.map((c, i) => {
          const d = state.cards[c.id] ?? {};
          const next = d.dueDay ? nextOccurrence(d.dueDay, today) : null;
          const pct = utilizationPct(d.balanceCents, d.limitCents);
          const name = shortName(c);
          return (
            <ListItem key={c.id} flush divider={i < rows.length - 1}>
              <ListButton onClick={() => setEditId(c.id)} data-testid="due-row" style={{ minHeight: 64, paddingBlock: 12, gap: 16, alignItems: 'flex-start' }}>
                <Box style={{ paddingTop: 2 }}><CardLogo card={c} /></Box>
                <Stack spacing={0.5} style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontWeight: 600 }}>{name}</Text>
                  {next ? <Text>{dueText(daysUntil(today, next))} ({prettyDate(next, false)})</Text>
                    : <Text color="secondary">{hasAny(d) ? 'Add a due day' : 'Add details'}</Text>}
                  {pct != null && <>
                    <Text variant="body2" style={{ color: TEXT[bandOf(pct)] }}>Using {pct}% of your limit</Text>
                    <Bar pct={pct} band={bandOf(pct)} label={`${name}: ${pct}% of limit used`} />
                  </>}
                  {d.closingDay && <Text variant="body2" color="secondary">Statement closes on the {d.closingDay}{ord(d.closingDay)}</Text>}
                </Stack>
              </ListButton>
            </ListItem>
          );
        })}
      </List>
      <Text variant="body2" color="secondary">Under 30% is usually good for your credit score. 30 to 50% is okay. Over 50% is high.</Text>
      {anyDue && <Box><Button variant="outlined" startIcon={<CalendarAddIcon />} onClick={calendar}>Add due dates to my calendar</Button></Box>}
      <Details title="What’s this?">
        <Stack spacing={1}>
          <Text>Your statement closing date is the day your card adds up the month. Your due date is the last day to pay, usually a few weeks later.</Text>
          <Text>The balance on the closing date is often what gets reported to the credit bureaus. Paying down before it closes can make that number smaller.</Text>
          <Text>Using less of your limit is one of several things that go into a credit score. We can’t say how much any change will move yours.</Text>
        </Stack>
      </Details>
      <Text variant="body2" color="secondary">Estimates for your own planning. Not financial advice.</Text>
      <DueDialog name={editing ? shortName(editing) : null} details={editId ? state.cards[editId] ?? {} : {}} onClose={() => setEditId(null)}
        onSave={d => editId && setCard(editId, d)} onClear={() => editId && setCard(editId, null)} />
    </Page>
  );
}
const ord = (n: number) => n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10 > 3 ? 0 : n % 10];
