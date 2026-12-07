import { lazy, Suspense, useEffect } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Shell } from './app/Shell';
import { PageSkeleton } from './app/PageSkeleton';
import { EmptyState } from './ui/EmptyState';
import { Button, ButtonLink } from './ui/Button';
import { Surface } from './ui/Surface';
import { useData } from './lib/data';
import { prettyDate } from './lib/dates';
import { IncomingShare } from './components/IncomingShare';
import { SaveNotices } from './components/SaveNotices';
import { ToastProvider } from './ui/Toast';
import { usePageTitle } from './lib/usePageTitle';
import { TOOLS } from './features/tools/registry';

const HomePage = lazy(() => import('./pages/HomePage'));
const AddCardsPage = lazy(() => import('./pages/AddCardsPage'));
const WhichCardPage = lazy(() => import('./pages/WhichCardPage'));
const FreeMoneyPage = lazy(() => import('./pages/FreeMoneyPage'));
const CardPage = lazy(() => import('./pages/CardPage'));
const BackupPage = lazy(() => import('./pages/BackupPage'));
const MorePage = lazy(() => import('./pages/MorePage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const StyleguidePage = lazy(() => import('./pages/StyleguidePage'));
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

export { activeTab } from './app/nav';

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
  if (loading) return <PageSkeleton />;
  if (error) return (
    <div className="page"><Surface padding="lg">
      <EmptyState art={navigator.onLine === false ? "offline" : "error"} title="We couldn’t load the card facts." role="alert"
        action={<Button size="lg" onClick={reload}>Try again</Button>}>
        <p>Check your internet and try again. Your cards are still saved on this device.</p>
      </EmptyState>
    </Surface></div>
  );
  return <>{children}</>;
}

function NotFound() {
  usePageTitle('Page not found');
  return (
    <div className="page"><Surface padding="lg">
      <EmptyState art="search" titleAs="h1" title="We can’t find that page" action={<ButtonLink to="/" size="lg">Go to my cards</ButtonLink>}>
        <p>The link may be old or have a typo. Your cards are still safe.</p>
      </EmptyState>
    </Surface></div>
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
      <Shell footer={<Footer />} banner={<SaveNotices />}>
        <ScrollTop />
        <Suspense fallback={<PageSkeleton />}>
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
              <Route path="/styleguide" element={<StyleguidePage />} />
              {toolRoutes.map(t => <Route key={t.path} path={t.path} element={<t.Component />} />)}
              {Object.entries(REDIRECTS).map(([from, to]) => <Route key={from} path={from} element={<Navigate to={to} replace />} />)}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </DataGate>
        </Suspense>
      </Shell>
    </ToastProvider>
  );
}
