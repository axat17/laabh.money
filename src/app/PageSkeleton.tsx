import { useLocation } from 'react-router-dom';
import { Skeleton } from 'antd';

type Kind = 'home' | 'which' | 'free' | 'card' | 'list' | 'content' | 'tool';
const kindFor = (p: string): Kind =>
  p === '/' ? 'home' : p.startsWith('/which-card') ? 'which' : p.startsWith('/free-money') || p === '/calendar' ? 'free' : p.startsWith('/card/') ? 'card'
    : p === '/more' || p === '/backup' || p === '/add' || p.startsWith('/account') ? 'list' : ['/about', '/faq', '/privacy', '/methodology', '/disclaimer', '/terms'].includes(p) ? 'content' : 'tool';

const Block = ({ h, dark }: { h: number; dark?: boolean }) => <Skeleton.Node active className={`sk-block${dark ? ' is-velvet' : ''}`} style={{ height: h, width: '100%' }}><span /></Skeleton.Node>;
const Rows = ({ n = 4 }: { n?: number }) => (
  <div className="pp-panel pad-md sk-rows">
    {Array.from({ length: n }, (_, i) => <Skeleton key={i} active avatar={{ shape: 'square', size: 44 }} title={{ width: '50%' }} paragraph={{ rows: 1, width: '80%' }} />)}
  </div>
);

/** Placeholder shaped like the page that is loading (same blocks, same sizes — no layout jump). */
export function PageSkeleton() {
  const kind = kindFor(useLocation().pathname);
  return (
    <div className={`page page-skeleton sk-${kind}`} role="status" aria-label="Loading">
      <div className="sk-head"><Skeleton active title={{ width: 'min(420px, 70%)' }} paragraph={{ rows: 1, width: '60%' }} /></div>
      {kind === 'home' && <div className="sk-grid2"><Block h={300} dark /><Block h={300} /></div>}
      {kind === 'which' && <div className="sk-grid2"><Block h={420} /><Block h={420} /></div>}
      {kind === 'free' && <><Block h={170} dark /><Rows n={3} /></>}
      {kind === 'card' && <><Block h={260} dark /><Rows n={4} /></>}
      {kind === 'list' && <Rows n={6} />}
      {kind === 'content' && <Rows n={4} />}
      {kind === 'tool' && <><Block h={140} /><Rows n={4} /></>}
    </div>
  );
}
