// Small pieces shared by the v5 pages (worth it, more to get, report, subscriptions) and Home / Card page.
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Flex, Progress, Typography } from '../../components/kit';
import { Block } from '../../components/blocks';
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
    <div data-testid={cardId ? 'card-usage' : 'year-usage'}>
      <Typography.Text>{u.used > 0 ? <>You used <strong>{usd(u.used)}</strong> of <strong>{usd(u.total)}</strong> {cardId ? 'of its free money ' : ''}this year</> : <>Up to <strong>{usd(u.total)}</strong> of free money {cardId ? 'on this card ' : ''}to use in {year}</>}</Typography.Text>
      <Progress percent={u.pct} showInfo={false} aria-label={`Free money used in ${year}`} aria-valuetext={`${usd(u.used)} of ${usd(u.total)}`} />
    </div>
  );
}

/** The 0-100 wallet score with a plain breakdown and 3 ways to improve. */
export function ScorePanel({ compact }: { compact?: boolean }) {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const { wallet } = useWallet();
  const today = useToday();
  const { spend, isDefault } = useSpend();
  const s = useMemo(() => walletScore({ owned, wallet, spend, spendIsDefault: isDefault, today, ctx, creditPct: wallet.settings.creditUsagePct }), [owned, wallet, spend, isDefault, today, ctx]);
  if (!s) return null;
  return (
    <Block title="Your card score" description="A friendly 0 to 100 check-up of how well your cards work for you." data-testid="wallet-score">
      <Flex vertical gap={12}>
        <Flex gap={16} align="center">
          <Progress type="circle" percent={s.score} size={80} aria-label={`Score ${s.score} out of 100: ${s.band}`} format={() => <span>{s.score}</span>} />
          <div><Typography.Text strong>{s.band}</Typography.Text><br /><Typography.Text type="secondary">{s.summary}</Typography.Text></div>
        </Flex>
        {s.parts.filter(p => p.applies).map(p => (
          <div key={p.id}>
            <Flex justify="space-between"><Typography.Text>{p.label}</Typography.Text><Typography.Text>{Math.round(p.value * 100)}%</Typography.Text></Flex>
            <Progress percent={Math.round(p.value * 100)} showInfo={false} size="small" aria-label={p.label} />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>{p.words}</Typography.Text>
          </div>
        ))}
        <div>
          <Typography.Text strong>3 ways to make it better</Typography.Text>
          <ol style={{ margin: '4px 0 0', paddingInlineStart: 20 }}>{s.improvements.map(i => <li key={i.id}><Link to={i.to}>{i.text}</Link></li>)}</ol>
        </div>
      </Flex>
    </Block>
  );
}
