// Small pieces shared by the v5 pages (worth it, more to get, report, subscriptions) and Home / Card page.
import { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Progress, Stack, Text } from '../../ui';
import { Section } from '../../components/common';
import { useOwnedCards, useValuationCtx } from '../../components/walletUi';
import { useData } from '../../lib/data';
import { usd } from '../../lib/format';
import { spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { useWallet } from '../../lib/useWallet';
import { walletScore } from '../../lib/v5/walletScore';
import { yearUsage } from '../../lib/v5/usage';

/** Their own spending if they entered any, else the "Typical family" guess (flagged). */
export function useSpend() {
  const { wallet } = useWallet();
  return useMemo(() => spendOrDefault(wallet.spendProfile), [wallet.spendProfile]);
}

/** "You used $410 of $1,200 this year" with a friendly bar. `cardId` limits it to one card. */
export function UsageBar({ cardId }: { cardId?: string }) {
  const { cards } = useData();
  const { wallet } = useWallet();
  const today = useToday();
  const u = useMemo(() => yearUsage(cards, wallet, today, cardId), [cards, wallet, today, cardId]);
  if (u.total <= 0) return null;
  const year = today.slice(0, 4);
  return (
    <Box data-testid={cardId ? 'card-usage' : 'year-usage'}>
      <Text>{u.used > 0 ? <>You used <strong>{usd(u.used)}</strong> of <strong>{usd(u.total)}</strong> {cardId ? 'of its free money ' : ''}this year</> : <>Up to <strong>{usd(u.total)}</strong> of free money {cardId ? 'on this card ' : ''}to use in {year}</>}</Text>
      <Progress value={u.pct} color="success" aria-label={`Free money used in ${year}`} aria-valuetext={`${usd(u.used)} of ${usd(u.total)}`} style={{ marginTop: 8 }} />
    </Box>
  );
}

function ScoreRing({ score, band }: { score: number; band: string }) {
  return (
    <div role="progressbar" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100} aria-label={`Score ${score} out of 100: ${band}`} style={{ width: 88, flex: 'none', textAlign: 'center' }}>
      <Text variant="h1" component="div" aria-hidden="true">{score}</Text>
      <Progress value={score} color="success" aria-hidden="true" />
    </div>
  );
}

/** The 0-100 wallet score with a plain breakdown and 3 ways to improve. `compact` (Home): the number and the first thing to do. */
export function ScorePanel({ compact }: { compact?: boolean }) {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const { wallet } = useWallet();
  const today = useToday();
  const { spend, isDefault } = useSpend();
  const s = useMemo(() => walletScore({ owned, wallet, spend, spendIsDefault: isDefault, today, ctx, creditPct: wallet.settings.creditUsagePct }), [owned, wallet, spend, isDefault, today, ctx]);
  if (!s) return null;
  // Home already shows the free money to use, so suggest something else there.
  const first = s.improvements.find(i => i.id !== 'credits') ?? s.improvements[0];
  if (compact) return (
    <Section title="Your card score" data-testid="wallet-score" action={<RouterLink to="/report" style={{ marginRight: 8 }}>See why</RouterLink>}>
      <Stack direction="row" spacing={2} style={{ alignItems: 'center' }}>
        <ScoreRing score={s.score} band={s.band} />
        <Box><Text style={{ fontWeight: 600 }}>{s.band}</Text><RouterLink to={first.to}>{first.text}</RouterLink></Box>
      </Stack>
    </Section>
  );
  return (
    <Section title="Your card score" description="A friendly 0 to 100 check-up of how well your cards work for you." data-testid="wallet-score">
      <Stack spacing={1.5}>
        <Stack direction="row" spacing={2} style={{ alignItems: 'center' }}>
          <ScoreRing score={s.score} band={s.band} />
          <Box><Text style={{ fontWeight: 600 }}>{s.band}</Text><Text color="secondary">{s.summary}</Text></Box>
        </Stack>
        {s.parts.filter(p => p.applies).map(p => (
          <Box key={p.id}>
            <Stack direction="row" style={{ justifyContent: 'space-between' }}><Text>{p.label}</Text><Text>{Math.round(p.value * 100)}%</Text></Stack>
            <Progress value={Math.round(p.value * 100)} aria-label={p.label} />
            <Text variant="caption" color="secondary">{p.words}</Text>
          </Box>
        ))}
        <Box>
          <Text style={{ fontWeight: 600 }}>3 ways to make it better</Text>
          <Box component="ol" style={{ margin: 0, marginTop: 4, paddingLeft: 20 }}>{s.improvements.map(i => <li key={i.id}><RouterLink to={i.to}>{i.text}</RouterLink></li>)}</Box>
        </Box>
      </Stack>
    </Section>
  );
}
