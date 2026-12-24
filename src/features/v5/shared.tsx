// Small pieces shared by the v5 pages (worth it, more to get, report, subscriptions) and Home / Card page.
import { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import LinearProgress from '@mui/material/LinearProgress';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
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
      <Typography>{u.used > 0 ? <>You used <strong>{usd(u.used)}</strong> of <strong>{usd(u.total)}</strong> {cardId ? 'of its free money ' : ''}this year</> : <>Up to <strong>{usd(u.total)}</strong> of free money {cardId ? 'on this card ' : ''}to use in {year}</>}</Typography>
      <LinearProgress variant="determinate" value={u.pct} color="success" aria-label={`Free money used in ${year}`} aria-valuetext={`${usd(u.used)} of ${usd(u.total)}`} sx={{ mt: 1 }} />
    </Box>
  );
}

function ScoreRing({ score, band }: { score: number; band: string }) {
  return (
      <Box sx={{ position: 'relative', display: 'inline-flex' }} role="progressbar" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100} aria-label={`Score ${score} out of 100: ${band}`}>
        <CircularProgress variant="determinate" value={score} size={80} aria-hidden="true" />
        <Typography variant="h2" component="span" aria-hidden="true" sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{score}</Typography>
      </Box>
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
    <Section title="Your card score" data-testid="wallet-score" action={<Link component={RouterLink} to="/report" sx={{ mr: 1 }}>See why</Link>}>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <ScoreRing score={s.score} band={s.band} />
        <Box><Typography sx={{ fontWeight: 600 }}>{s.band}</Typography><Link component={RouterLink} to={first.to}>{first.text}</Link></Box>
      </Stack>
    </Section>
  );
  return (
    <Section title="Your card score" description="A friendly 0 to 100 check-up of how well your cards work for you." data-testid="wallet-score">
      <Stack spacing={1.5}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <ScoreRing score={s.score} band={s.band} />
          <Box><Typography sx={{ fontWeight: 600 }}>{s.band}</Typography><Typography color="text.secondary">{s.summary}</Typography></Box>
        </Stack>
        {s.parts.filter(p => p.applies).map(p => (
          <Box key={p.id}>
            <Stack direction="row" sx={{ justifyContent: 'space-between' }}><Typography>{p.label}</Typography><Typography>{Math.round(p.value * 100)}%</Typography></Stack>
            <LinearProgress variant="determinate" value={Math.round(p.value * 100)} aria-label={p.label} />
            <Typography variant="caption" color="text.secondary">{p.words}</Typography>
          </Box>
        ))}
        <Box>
          <Typography sx={{ fontWeight: 600 }}>3 ways to make it better</Typography>
          <Box component="ol" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>{s.improvements.map(i => <li key={i.id}><Link component={RouterLink} to={i.to}>{i.text}</Link></li>)}</Box>
        </Box>
      </Stack>
    </Section>
  );
}
