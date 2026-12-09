// Small pieces shared by the v5 pages (worth it, more to get, report, subscriptions) and Home / Card page.
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Progress } from 'antd';
import { ChevronRight } from 'lucide-react';
import { useOwnedCards, useValuationCtx } from '../../components/ui';
import { useData } from '../../lib/data';
import { usd } from '../../lib/format';
import { spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { useWallet } from '../../lib/useWallet';
import { walletScore } from '../../lib/v5/walletScore';
import { yearUsage } from '../../lib/v5/usage';
import { Panel } from '../../kit/Panel';

/** Their own spending if they entered any, else the "Typical family" guess (flagged). */
export function useSpend() {
  const { wallet } = useWallet();
  return useMemo(() => spendOrDefault(wallet.spendProfile), [wallet.spendProfile]);
}

/** "You used $410 of $1,200 this year" with a friendly bar. `cardId` limits it to one card. */
export function UsageBar({ cardId, className }: { cardId?: string; className?: string }) {
  const { cards } = useData();
  const { wallet } = useWallet();
  const today = useToday();
  const u = useMemo(() => yearUsage(cards, wallet, today, cardId), [cards, wallet, today, cardId]);
  if (u.total <= 0) return null;
  const year = today.slice(0, 4);
  return (
    <div className={`v5-usage${className ? ' ' + className : ''}`} data-testid={cardId ? 'card-usage' : 'year-usage'}>
      <p className="v5-usage-line">{u.used > 0 ? <>You used <strong className="num">{usd(u.used)}</strong> of <strong className="num">{usd(u.total)}</strong> {cardId ? 'of its free money ' : ''}this year</> : <>Up to <strong className="num">{usd(u.total)}</strong> of free money {cardId ? 'on this card ' : ''}to use in {year}</>}</p>
      <Progress percent={u.pct} showInfo={false} strokeLinecap="round" aria-label={`Free money used in ${year}`} aria-valuetext={`${usd(u.used)} of ${usd(u.total)}`} />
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
    <Panel className="v5-score" title="Your card score" description="A friendly 0 to 100 check-up of how well your cards work for you." data-testid="wallet-score">
      <div className="v5-score-top">
        <div className="v5-score-ring">
          <Progress type="circle" percent={s.score} aria-label={`Score ${s.score} out of 100: ${s.band}`} size={96} strokeLinecap="round" format={() => <span className="v5-score-num num">{s.score}</span>} />
        </div>
        <div className="v5-score-text"><p className="v5-score-band">{s.band}</p><p className="pp-muted">{s.summary}</p></div>
      </div>
      <ul className="v5-score-parts">
        {s.parts.filter(p => p.applies).map(p => (
          <li key={p.id}><div className="v5-part-head"><span>{p.label}</span><span className="num">{Math.round(p.value * 100)}%</span></div>
            <Progress percent={Math.round(p.value * 100)} showInfo={false} size="small" strokeLinecap="round" aria-label={p.label} /><p className="pp-small pp-muted">{p.words}</p></li>
        ))}
      </ul>
      {!compact && <h3 className="v5-sub-h">3 ways to make it better</h3>}
      {compact && <p className="v5-sub-h">3 ways to make it better</p>}
      <ol className="v5-improve">{s.improvements.map(i => <li key={i.id}><Link to={i.to} className="pp-more-link">{i.text}<ChevronRight size={16} aria-hidden="true" /></Link></li>)}</ol>
    </Panel>
  );
}
