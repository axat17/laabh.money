import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import { EmptyState, NumField, Page, PageHeader, Section, ToggleChip } from '../components/common';
import { CardArt } from '../components/CardArt';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/walletUi';
import { usd } from '../lib/format';
import { howOften, moneyTitle, money100, shortName } from '../lib/plain';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { matchSubscriptions } from '../lib/v5/subscriptions';
import { SubscriptionsFile, type Subscription } from '../lib/v5/subscriptionsSchema';

const GROUPS: Subscription['group'][] = ['Streaming', 'Music & audio', 'Delivery & rides', 'News', 'Shopping', 'Fitness & travel'];
const d2 = (n: number) => usd(n, n % 1 ? 2 : 0);

export default function SubscriptionsPage() {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  const { wallet, actions } = useWallet();
  const [list, setList] = useState<Subscription[] | null>(null);
  useEffect(() => { import('../data/subscriptions.json').then(m => setList(SubscriptionsFile.parse(m.default))); }, []);
  const chosen = useMemo(() => (list ?? []).filter(s => wallet.subscriptions[s.id]).map(sub => ({ sub, monthlyUsd: wallet.subscriptions[sub.id].monthlyUsd })), [list, wallet.subscriptions]);
  const res = useMemo(() => matchSubscriptions(chosen, owned, today, ctx), [chosen, owned, today, ctx]);
  const header = <PageHeader title="Subscriptions" what="Pick the things you pay for every month. We’ll show which card pays for them, or which card to use." />;
  if (!owned.length) return <Page>{header}<NoCardsYet why="Add a card to see this. Then we’ll match it to your subscriptions." /></Page>;
  const t = res.totals;
  return (
    <Page narrow>
      {header}
      <Section title="What do you pay for?" description="Tap the ones you have. Prices are typical; you can change them below.">
        {!list ? <Typography color="text.secondary" role="status">Loading the list…</Typography> : (
          <Stack spacing={1.5}>
            {GROUPS.map(g => {
              const items = list.filter(s => s.group === g);
              return items.length ? (
                <Box key={g} role="group" aria-label={g}>
                  <Typography sx={{ fontWeight: 600 }}>{g}</Typography>
                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 0.75 }}>
                    {items.map(s => { const on = !!wallet.subscriptions[s.id]; return (
                      <ToggleChip key={s.id} on={on} onClick={() => actions.setSubscription(s.id, on ? null : s.monthlyUsd)}>{s.name}</ToggleChip>
                    ); })}
                  </Stack>
                </Box>
              ) : null;
            })}
          </Stack>
        )}
      </Section>
      {chosen.length === 0 ? (
        <EmptyState title="Pick a subscription to start" role="status">We’ll check your cards for free money that pays for it.</EmptyState>
      ) : <>
        <Card role="region" aria-label="Covered by your cards"><CardContent>
          <Typography sx={{ fontWeight: 600 }} color="primary.dark">Covered by your cards</Typography>
          <Typography variant="h2" component="h2" data-testid="subs-covered" sx={{ my: 0.5 }}>{t.coveredYear > 0 ? <>Your card free money pays about <Box component="span" sx={{ color: 'success.main' }}>{d2(Math.round(t.coveredMonth * 100) / 100)}</Box> a month ({d2(Math.round(t.coveredYear))} a year)</> : 'None of your card free money pays for these. Use the best card for each one below.'}</Typography>
          <Typography color="text.secondary">You pay about {d2(Math.round(t.monthlyUsd * 100) / 100)} a month in all{t.coveredYear > 0 ? `, so about ${d2(Math.round(t.youPayMonth * 100) / 100)} comes out of your own pocket` : ''}.</Typography>
        </CardContent></Card>
        <Stack spacing={2} component="ul" aria-label="Your subscriptions" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {res.rows.map(r => (
            <li key={r.sub.id}><Card data-testid={`sub-${r.sub.id}`}><CardContent>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
                <Typography variant="h3" component="h3">{r.sub.name}</Typography>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <NumField prefix="$" min={0} max={999} precision={2} value={r.monthlyUsd} label={`Price per month for ${r.sub.name}`} size="small" sx={{ width: 160 }}
                    onChange={v => actions.setSubscription(r.sub.id, typeof v === 'number' ? v : 0)} /> <span>a month</span>
                  <IconButton aria-label={`Remove ${r.sub.name}`} onClick={() => actions.setSubscription(r.sub.id, null)}><CloseIcon /></IconButton>
                </Stack>
              </Stack>
              <Stack spacing={1} sx={{ mt: 1 }}>
                {r.matches.filter(m => m.kind === 'covers').map(m => (
                  <Alert key={m.card.id + m.benefit.id} severity="success" icon={<CardArt card={m.card} size="sm" />}><strong>Your {shortName(m.card)} can pay for this.</strong> It has {moneyTitle(m.benefit)} ({howOften(m.benefit.period)}). {m.note} {m.coveredYear > 0 ? `About ${d2(Math.round(m.coveredYear))} a year.` : ''}</Alert>
                ))}
                {r.matches.filter(m => m.kind === 'maybe').map(m => (
                  <Alert key={m.card.id + m.benefit.id} severity="info" icon={<CardArt card={m.card} size="sm" />}><strong>It might help:</strong> your {shortName(m.card)} has {moneyTitle(m.benefit)}. {m.note ?? 'Check that it counts for this.'}</Alert>
                ))}
                {!r.fullyCovered && r.payWith && <Typography>{r.coveredYear > 0 ? 'For the rest, pay' : 'Pay'} with your <Link component={RouterLink} to={`/card/${r.payWith.card.id}`}>{shortName(r.payWith.card)}</Link>: you get about {money100(r.payWith.per100)} back for every $100.</Typography>}
              </Stack>
            </CardContent></Card></li>
          ))}
        </Stack>
      </>}
      <Typography variant="body2" color="text.secondary">Prices are what these usually cost in the US. We only say a card pays for something when the card’s list of free money says so.</Typography>
    </Page>
  );
}
