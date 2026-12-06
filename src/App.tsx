import { lazy, Suspense, useEffect } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useData } from './lib/data';
import { prettyDate } from './lib/dates';
import { IncomingShare } from './components/IncomingShare';
import { SaveNotices } from './components/SaveNotices';
import { ToastProvider } from './components/Toast';
import { PageIntro } from './components/ui';
import { TOOLS } from './features/tools/registry';

const HomePage = lazy(() => import('./pages/HomePage'));
const AddCardsPage = lazy(() => import('./pages/AddCardsPage'));
const WhichCardPage = lazy(() => import('./pages/WhichCardPage'));
const FreeMoneyPage = lazy(() => import('./pages/FreeMoneyPage'));
const CardPage = lazy(() => import('./pages/CardPage'));
const BackupPage = lazy(() => import('./pages/BackupPage'));
const MorePage = lazy(() => import('./pages/MorePage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const Content = {
  about: lazy(() => import('./pages/ContentPages').then(m => ({ default: m.AboutPage }))),
  privacy: lazy(() => import('./pages/ContentPages').then(m => ({ default: m.PrivacyPage }))),
  methodology: lazy(() => import('./pages/ContentPages').then(m => ({ default: m.MethodologyPage }))),
  faq: lazy(() => import('./pages/ContentPages').then(m => ({ default: m.FaqPage }))),
  disclaimer: lazy(() => import('./pages/ContentPages').then(m => ({ default: m.DisclaimerPage }))),
};
// Tools pages are discovered from src/features/tools/<file>.tsx (see registry.ts) and lazy-loaded.
const toolModules = import.meta.glob('./features/tools/*Page.tsx') as Record<string, () => Promise<{ default: React.ComponentType }>>;
const toolRoutes = TOOLS.map(t => ({ ...t, Component: lazy(toolModules[`./features/tools/${t.file}.tsx`]) }));

/** Old links keep working. */
export const REDIRECTS: Record<string, string> = {
  '/wallet': '/', '/cards': '/add', '/benefits': '/free-money', '/best': '/which-card', '/merchants': '/which-card',
  '/tools': '/more', '/settings': '/backup', '/export': '/backup', '/home': '/',
};

const TABS = [
  { to: '/', emoji: '🃏', label: 'My cards', match: (p: string) => p === '/' || p === '/add' || p.startsWith('/card/') },
  { to: '/which-card', emoji: '🛒', label: 'Which card?', match: (p: string) => p.startsWith('/which-card') },
  { to: '/free-money', emoji: '🎁', label: 'Free money', match: (p: string) => p.startsWith('/free-money') },
  { to: '/more', emoji: '☰', label: 'More', match: () => true },
];
export const activeTab = (path: string) => TABS.find(t => t.match(path))!.to;

function Header() {
  const { pathname } = useLocation();
  const active = activeTab(pathname);
  return (
    <header className="topbar">
      <div className="wrap">
        <Link to="/" className="brand" aria-label="Laabh home"><span className="brand-dot" aria-hidden="true" />Laabh</Link>
        <nav className="tabbar" aria-label="Main">
          <ul>
            {TABS.map(t => (
              <li key={t.to}><Link to={t.to} aria-current={active === t.to ? 'page' : undefined}><span className="ti" aria-hidden="true">{t.emoji}</span><span>{t.label}</span></Link></li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  const { meta } = useData();
  return (
    <footer className="site-footer">
      <div className="wrap stack-sm">
        <div className="row"><Link to="/about">How Laabh works</Link><Link to="/faq">Questions</Link><Link to="/privacy">Privacy</Link><Link to="/disclaimer">Small print</Link></div>
        <p style={{ margin: 0 }}>Free. No ads. Not part of any bank. Not money advice — always check with your bank.
          {meta && <> Card facts updated <time dateTime={meta.generatedAt}>{prettyDate(meta.generatedAt.slice(0, 10))}</time>.</>}</p>
      </div>
    </footer>
  );
}

function DataGate({ children }: { children: React.ReactNode }) {
  const { loading, error, reload } = useData();
  if (loading) return <p role="status" className="muted">Loading…</p>;
  if (error) return (
    <div className="note stack-sm" role="alert">
      <strong>We couldn’t load the card facts.</strong>
      <span>Check your internet and try again.</span>
      <div><button className="btn" type="button" onClick={reload}>Try again</button></div>
    </div>
  );
  return <>{children}</>;
}

function NotFound() {
  return (
    <div className="stack">
      <PageIntro emoji="🤔" title="We can’t find that page" what="The link may be old or have a typo. Your cards are still safe." />
      <p><Link className="btn big" to="/">Go to my cards</Link></p>
    </div>
  );
}

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { if (!pathname.startsWith('/which-card/')) window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  return (
    <ToastProvider>
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      <SaveNotices />
      <main id="main" tabIndex={-1}>
        <div className="wrap">
          <ScrollTop />
          <Suspense fallback={<p role="status" className="muted">Loading…</p>}>
            <DataGate>
              <IncomingShare />
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/add" element={<AddCardsPage />} />
                <Route path="/which-card" element={<WhichCardPage />} />
                <Route path="/which-card/store/:store" element={<WhichCardPage />} />
                <Route path="/which-card/:category" element={<WhichCardPage />} />
                <Route path="/free-money" element={<FreeMoneyPage />} />
                <Route path="/card/:id" element={<CardPage />} />
                <Route path="/backup" element={<BackupPage />} />
                <Route path="/more" element={<MorePage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/about" element={<Content.about />} />
                <Route path="/privacy" element={<Content.privacy />} />
                <Route path="/methodology" element={<Content.methodology />} />
                <Route path="/faq" element={<Content.faq />} />
                <Route path="/disclaimer" element={<Content.disclaimer />} />
                {toolRoutes.map(t => <Route key={t.path} path={t.path} element={<t.Component />} />)}
                {Object.entries(REDIRECTS).map(([from, to]) => <Route key={from} path={from} element={<Navigate to={to} replace />} />)}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </DataGate>
          </Suspense>
        </div>
      </main>
      <Footer />
    </ToastProvider>
  );
}
