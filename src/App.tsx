import { lazy, Suspense, useEffect } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Button, Flex } from './components/kit';
import { Shell } from './app/Shell';
import { PageSkeleton } from './app/PageSkeleton';
import { LinkButton, ToastProvider } from './components/common';
import { useData } from './lib/data';
import { prettyDate } from './lib/dates';
import { authEnabled } from './lib/auth/config';
import { readShareCode } from './lib/store';
import { SaveNotices } from './components/SaveNotices';
import { FeedbackProvider } from './components/Feedback';
import { usePageTitle } from './lib/usePageTitle';
import { TOOLS } from './features/tools/registry';

/** First-load fallback screens: plain text, so Card and Empty stay out of the first download. */
function Notice({ title, children, action, role }: { title: string; children?: React.ReactNode; action?: React.ReactNode; role?: 'alert' }) {
  return <Flex vertical align="center" gap={8} role={role} className="px-4 py-12 text-center"><h2 className="text-xl font-semibold">{title}</h2>{children && <span data-testid="page-what" className="text-muted-foreground">{children}</span>}{action}</Flex>;
}

// Only loaded when the page was opened from a secret link (keeps Modal/Drawer out of the first download).
const IncomingShare = lazy(() => import('./components/IncomingShare').then(m => ({ default: m.IncomingShare })));
// Read once at start-up: the /load route redirects (and the code is stripped) before the lazy chunk arrives.
const initialShare = typeof window !== 'undefined' ? readShareCode(window.location) : null;
const NearbyPage = lazy(() => import('./pages/NearbyPage'));
const AlertsPage = lazy(() => import('./pages/AlertsPage'));
// Debt & loans (lazy: kept out of the first download)
const MyDebtsPage = lazy(() => import('./features/debt/MyDebtsPage'));
const PayoffPage = lazy(() => import('./features/debt/PayoffPage'));
const LoansPage = lazy(() => import('./features/debt/LoansPage'));
const LearnPage = lazy(() => import('./features/debt/LearnPage'));
const LegalPage = lazy(() => import('./pages/LegalPage'));
const HomePage = lazy(() => import('./pages/HomePage'));
const AddCardsPage = lazy(() => import('./pages/AddCardsPage'));
const WhichCardPage = lazy(() => import('./pages/WhichCardPage'));
const FreeMoneyPage = lazy(() => import('./pages/FreeMoneyPage'));
const CardPage = lazy(() => import('./pages/CardPage'));
const BackupPage = lazy(() => import('./pages/BackupPage'));
const MorePage = lazy(() => import('./pages/MorePage'));
const WorthItPage = lazy(() => import('./pages/WorthItPage'));
const MoreToGetPage = lazy(() => import('./pages/MoreToGetPage'));
const ReportPage = lazy(() => import('./pages/ReportPage'));
const SubscriptionsPage = lazy(() => import('./pages/SubscriptionsPage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const AccountPage = lazy(() => import('./pages/account/AccountPage'));
const VerifiedPage = lazy(() => import('./pages/account/AccountPage').then(m => ({ default: m.VerifiedPage })));
const AdminPage = lazy(() => import('./pages/admin/AdminPage'));
const ResetPage = lazy(() => import('./pages/account/AccountPage').then(m => ({ default: m.ResetPage })));
const Content = {
  about: lazy(() => import('./pages/ContentPages').then(m => ({ default: m.AboutPage }))),
  methodology: lazy(() => import('./pages/ContentPages').then(m => ({ default: m.MethodologyPage }))),
  faq: lazy(() => import('./pages/ContentPages').then(m => ({ default: m.FaqPage }))),
};
// Tools pages are discovered from src/features/tools/<file>.tsx (see registry.ts) and lazy-loaded.
const toolModules = import.meta.glob('./features/tools/*Page.tsx') as Record<string, () => Promise<{ default: React.ComponentType }>>;
const toolRoutes = TOOLS.map(t => ({ ...t, Component: lazy(toolModules[`./features/tools/${t.file}.tsx`]) }));

/** Old links keep working. */
export const REDIRECTS: Record<string, string> = {
  '/wallet': '/', '/cards': '/add', '/benefits': '/free-money', '/best': '/which-card', '/merchants': '/which-card',
  '/tools': '/more', '/settings': '/backup', '/export': '/backup', '/home': '/',
  // Secret links (#/load?w=…): <IncomingShare/> reads the code first, then we land on My cards.
  '/load': '/',
};

export { activeTab } from './app/nav';

function Footer() {
  const { meta } = useData();
  return (
    <footer className="px-4 pt-2 pb-6 text-center text-sm md:px-8">
      <nav aria-label="About and legal" className="mb-2 flex flex-wrap justify-center gap-x-2">
        {[['/about', 'How PerkPilot works'], ['/faq', 'Questions'], ['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/disclaimer', 'Small print'], ['/cookies', 'Cookies']].map(([to, label]) => (
          <Link key={to} to={to} className="inline-flex min-h-11 items-center px-1">{label}</Link>
        ))}
      </nav>
      <p className="text-muted-foreground">Free. No ads. Not part of any bank. Not money advice — always check with your bank.
        {meta && <> Card facts updated <time dateTime={meta.generatedAt}>{prettyDate(meta.generatedAt.slice(0, 10))}</time>.</>}</p>
    </footer>
  );
}

function DataGate({ children }: { children: React.ReactNode }) {
  const { loading, error, reload } = useData();
  if (loading) return <PageSkeleton />;
  if (error) return (
    <Notice title="We couldn’t load the card facts." role="alert" action={<Button type="primary" onClick={reload}>Try again</Button>}>
      Check your internet and try again. Your cards are still saved on this device.
    </Notice>
  );
  return <>{children}</>;
}

export function NotFound() {
  usePageTitle('Page not found');
  return (
    <>
      <h1 className="sr-only">We can’t find that page</h1>
      <Notice title="We can’t find that page" action={<LinkButton to="/" type="primary">Go to my cards</LinkButton>}>The link may be old or have a typo. Your cards are still safe.</Notice>
    </>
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
      <FeedbackProvider>
      <Shell footer={<Footer />} banner={<SaveNotices />}>
        <ScrollTop />
        <Suspense fallback={<PageSkeleton />}>
          <DataGate>
            {initialShare && <Suspense fallback={null}><IncomingShare initial={initialShare} /></Suspense>}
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
              <Route path="/worth-it" element={<WorthItPage />} />
              <Route path="/more-to-get" element={<MoreToGetPage />} />
              <Route path="/report" element={<ReportPage />} />
              <Route path="/subscriptions" element={<SubscriptionsPage />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/about" element={<Content.about />} />
              <Route path="/privacy" element={<LegalPage doc="privacy" />} />
              <Route path="/cookies" element={<LegalPage doc="cookies" />} />
              <Route path="/debts" element={<MyDebtsPage />} />
              <Route path="/payoff" element={<PayoffPage />} />
              <Route path="/loans" element={<LoansPage />} />
              <Route path="/learn" element={<LearnPage />} />
              <Route path="/learn/:slug" element={<LearnPage />} />
              <Route path="/near-me" element={<NearbyPage />} />
              <Route path="/alerts" element={<AlertsPage />} />
              <Route path="/terms" element={<LegalPage doc="terms" />} />
              <Route path="/methodology" element={<Content.methodology />} />
              <Route path="/faq" element={<Content.faq />} />
              <Route path="/disclaimer" element={<LegalPage doc="disclaimer" />} />
              {authEnabled && <>
                <Route path="/account" element={<AccountPage />} />
                <Route path="/account/verified" element={<VerifiedPage />} />
                <Route path="/account/reset" element={<ResetPage />} />
                <Route path="/admin" element={<AdminPage />} />
              </>}
              {toolRoutes.map(t => <Route key={t.path} path={t.path} element={<t.Component />} />)}
              {Object.entries(REDIRECTS).map(([from, to]) => <Route key={from} path={from} element={<Navigate to={to} replace />} />)}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </DataGate>
        </Suspense>
      </Shell>
      </FeedbackProvider>
    </ToastProvider>
  );
}
