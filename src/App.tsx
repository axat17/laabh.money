import { lazy, Suspense } from 'react';
import { RouteErrorBoundary } from './components/RouteErrorBoundary';
import { useLocation, Link as RouterLink, Navigate, Route, Routes } from 'react-router-dom';
import { Box, Button, Stack, Text } from './ui';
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

/** First-load fallback screens: plain text. */
function Notice({ title, children, action, role }: { title: string; children?: React.ReactNode; action?: React.ReactNode; role?: 'alert' }) {
  return (
    <Stack spacing={1} role={role} style={{ alignItems: 'center', textAlign: 'center', paddingBlock: 48, paddingInline: 16 }}>
      <Text variant="h2" component="h2">{title}</Text>
      {children && <Text color="secondary" data-testid="page-what">{children}</Text>}
      {action}
    </Stack>
  );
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
const CalculatorsPage = lazy(() => import('./features/calc/CalculatorsPage'));
const CalcPage = lazy(() => import('./features/calc/CalcPage'));
const BuyHomePage = lazy(() => import('./features/home-cost/BuyHomePage'));
const LandingPage = lazy(() => import('./features/landing/LandingPage'));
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
const ProgressPage = lazy(() => import('./features/habits/ProgressPage'));
const CheckInPage = lazy(() => import('./features/habits/CheckInPage'));
const GoalsPage = lazy(() => import('./features/goals/GoalsPage'));
const NetWorthPage = lazy(() => import('./features/networth/NetWorthPage'));
const BudgetPage = lazy(() => import('./features/budget/BudgetPage'));
const DuePage = lazy(() => import('./features/due/DuePage'));
const ApplicationsPage = lazy(() => import('./features/applications/ApplicationsPage'));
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
    <Box component="footer" style={{ paddingInline: 16, paddingTop: 16, paddingBottom: 32, textAlign: 'center' }}>
      <Stack component="nav" aria-label="About and legal" direction="row" spacing={2} style={{ justifyContent: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
        {[['/about', 'How PerkPilot works'], ['/faq', 'Questions'], ['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/disclaimer', 'Small print'], ['/cookies', 'Cookies']].map(([to, label]) => (
          <RouterLink key={to} to={to} style={{ padding: '4px 0' }}>{label}</RouterLink>
        ))}
      </Stack>
      <Text variant="body2" color="secondary">Free. No ads. Not part of any bank. Not money advice — always check with your bank.
        {meta && <> Card facts updated <time dateTime={meta.generatedAt}>{prettyDate(meta.generatedAt.slice(0, 10))}</time>.</>}</Text>
    </Box>
  );
}

function DataGate({ children }: { children: React.ReactNode }) {
  const { loading, error, reload } = useData();
  if (loading) return <PageSkeleton />;
  if (error) return (
    <Notice title="We couldn’t load the card facts." role="alert" action={<Button variant="contained" onClick={reload}>Try again</Button>}>
      Check your internet and try again. Your cards are still saved on this device.
    </Notice>
  );
  return <>{children}</>;
}

export function NotFound() {
  usePageTitle('Page not found');
  return (
    <>
      <Text variant="h1" component="h1" className="sr-only">We can’t find that page</Text>
      <Notice title="We can’t find that page" action={<LinkButton to="/">Go to my cards</LinkButton>}>The link may be old or have a typo. Your cards are still safe.</Notice>
    </>
  );
}

export default function App() {
  const { pathname } = useLocation();
  return (
    <ToastProvider>
      <FeedbackProvider>
      <Shell footer={<Footer />} banner={<SaveNotices />}>
        <RouteErrorBoundary at={pathname}><Suspense fallback={<PageSkeleton />}>
          <DataGate>
            {initialShare && <Suspense fallback={null}><IncomingShare initial={initialShare} /></Suspense>}
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/welcome" element={<LandingPage />} />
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
              <Route path="/budget" element={<BudgetPage />} />
              <Route path="/due" element={<DuePage />} />
              <Route path="/applications" element={<ApplicationsPage />} />
              <Route path="/progress" element={<ProgressPage />} />
              <Route path="/check-in" element={<CheckInPage />} />
              <Route path="/goals" element={<GoalsPage />} />
              <Route path="/net-worth" element={<NetWorthPage />} />
              <Route path="/about" element={<Content.about />} />
              <Route path="/privacy" element={<LegalPage doc="privacy" />} />
              <Route path="/cookies" element={<LegalPage doc="cookies" />} />
              <Route path="/debts" element={<MyDebtsPage />} />
              <Route path="/payoff" element={<PayoffPage />} />
              <Route path="/loans" element={<LoansPage />} />
              <Route path="/calculators" element={<CalculatorsPage />} />
              <Route path="/calculators/:id" element={<CalcPage />} />
              <Route path="/buy-a-home" element={<BuyHomePage />} />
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
        </Suspense></RouteErrorBoundary>
      </Shell>
      </FeedbackProvider>
    </ToastProvider>
  );
}
