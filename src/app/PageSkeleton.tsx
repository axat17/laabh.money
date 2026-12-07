import { useLocation } from 'react-router-dom';
import { Skeleton, SkeletonText } from '../ui/Skeleton';

type Kind = 'home' | 'which' | 'free' | 'card' | 'list' | 'content' | 'tool';
const kindFor = (p: string): Kind =>
  p === '/' ? 'home' : p.startsWith('/which-card') ? 'which' : p.startsWith('/free-money') || p === '/calendar' ? 'free' : p.startsWith('/card/') ? 'card'
    : p === '/more' || p === '/backup' || p === '/add' ? 'list' : ['/about', '/faq', '/privacy', '/methodology', '/disclaimer'].includes(p) ? 'content' : 'tool';

const Head = () => (
  <div className="sk-head"><Skeleton width="min(420px, 70%)" height={36} radius={10} /><div className="sk-what"><SkeletonText lines={2} /></div></div>
);
const Block = ({ h, className }: { h: number; className?: string }) => <Skeleton className={className} height={h} radius={20} />;
const Rows = ({ n = 4, art = false }: { n?: number; art?: boolean }) => (
  <div className="sk-surface">
    <Skeleton width="40%" height={20} />
    {Array.from({ length: n }, (_, i) => (
      <div key={i} className="sk-row"><Skeleton width={art ? 64 : 40} height={40} radius={art ? 6 : 12} /><div className="grow"><SkeletonText lines={2} /></div><Skeleton width={56} height={28} radius={999} /></div>
    ))}
  </div>
);

/** Placeholder shaped like the page that is loading (same blocks, same sizes — no layout jump). */
export function PageSkeleton() {
  const kind = kindFor(useLocation().pathname);
  return (
    <div className={`page page-skeleton sk-${kind}`} role="status" aria-label="Loading">
      <Head />
      {kind === 'home' && <><div className="split"><Block h={360} /><Block h={360} /></div><div className="sk-cards">{[0, 1, 2, 3].map(i => <Skeleton key={i} height={112} radius={12} />)}</div></>}
      {kind === 'which' && <div className="split is-left"><div className="page"><Block h={110} /><div className="sk-tiles">{Array.from({ length: 12 }, (_, i) => <Skeleton key={i} height={64} radius={14} />)}</div></div><Block h={520} /></div>}
      {kind === 'free' && <><Block h={150} /><div className="sk-chips">{[0, 1, 2, 3].map(i => <Skeleton key={i} width={110} height={44} radius={999} />)}</div><Rows n={3} art /><Rows n={2} art /></>}
      {kind === 'card' && <><Block h={260} /><div className="split"><div className="page"><Block h={120} /><Rows n={4} /></div><Rows n={3} /></div></>}
      {kind === 'list' && <div className="page-narrow"><Rows n={6} /></div>}
      {kind === 'content' && <div className="split"><Block h={420} /><Rows n={4} /></div>}
      {kind === 'tool' && <><Block h={140} /><div className="split"><Rows n={4} /><Rows n={3} /></div></>}
    </div>
  );
}
