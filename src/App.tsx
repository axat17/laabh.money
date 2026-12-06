import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useData } from './lib/data';
import { prettyDate } from './lib/dates';
import { PersistenceBanner } from './components/PersistenceBanner';
import { IncomingShare } from './components/IncomingShare';
import { TOOLS } from './features/tools/registry';
import { REPO_URL } from './config';

const HomePage = lazy(() => import('./pages/HomePage'));
const CardsPage = lazy(() => import('./pages/CardsPage'));
const WalletPage = lazy(() => import('./pages/WalletPage'));
const BenefitsPage = lazy(() => import('./pages/BenefitsPage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const BestCardPage = lazy(() => import('./pages/BestCardPage'));
const MerchantsPage = lazy(() => import('./pages/MerchantsPage'));
const CardDetailPage = lazy(() => import('./pages/CardDetailPage'));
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

const PRIMARY = [['/', 'Home'], ['/wallet', 'My wallet'], ['/cards', 'Cards'], ['/benefits', 'Benefits'], ['/calendar', 'Calendar'], ['/best', 'Best card'], ['/merchants', 'Merchants']] as const;

function Header() {
  const [open, setOpen] = useState(false);
  const [tools, setTools] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); setTools(false); }, [loc.pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setTools(false); setOpen(false); } };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <header className="site-header">
      <div className="wrap">
        <Link to="/" className="brand"><span className="brand-dot" aria-hidden="true" />Laabh</Link>
        <button type="button" className="btn secondary sm nav-toggle" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(o => !o)}>{open ? 'Close' : 'Menu'}</button>
        <nav id="site-nav" className={`nav${open ? ' open' : ''}`} aria-label="Main">
          <ul>
            {PRIMARY.map(([to, label]) => <li key={to}><NavLink to={to} end={to === '/'}>{label}</NavLink></li>)}
            <li className="menu">
              <button type="button" className="menu-btn" aria-expanded={tools} aria-controls="tools-menu" onClick={() => setTools(t => !t)}>Tools ▾</button>
              {tools && (
                <ul id="tools-menu" className="submenu">
                  {toolRoutes.map(t => <li key={t.path}><NavLink to={t.path}>{t.label}</NavLink></li>)}
                </ul>
              )}
            </li>
            <li><NavLink to="/about">About</NavLink></li>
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
      <div className="wrap stack">
        <div className="row">
          <Link to="/about">About</Link><Link to="/methodology">Methodology</Link><Link to="/faq">FAQ</Link><Link to="/privacy">Privacy</Link><Link to="/disclaimer">Disclaimer</Link>
          <a href={REPO_URL} rel="noopener noreferrer">Source on GitHub</a>
        </div>
        <p>Laabh is free, has no accounts, no ads and no tracking, and is not affiliated with any card issuer. Card terms change often; always confirm with the issuer. Not financial advice.
          {meta && <> Data updated <time dateTime={meta.generatedAt}>{prettyDate(meta.generatedAt.slice(0, 10))}</time>.</>}</p>
      </div>
    </footer>
  );
}

function DataGate({ children }: { children: React.ReactNode }) {
  const { loading, error, reload, warnings } = useData();
  if (loading) return <p role="status" className="muted">Loading card data…</p>;
  if (error) return (
    <div className="notice error stack" role="alert">
      <strong>We couldn’t load the card data.</strong>
      <span>Check your connection and try again. ({error})</span>
      <div><button className="btn" type="button" onClick={reload}>Try again</button></div>
    </div>
  );
  return <>{warnings.length > 0 && <p className="small muted">Some entries were skipped because they failed validation.</p>}{children}</>;
}

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      <IncomingShare />
      <PersistenceBanner />
      <main id="main" tabIndex={-1}>
        <div className="wrap">
          <ScrollTop />
          <Suspense fallback={<p role="status" className="muted">Loading…</p>}>
            <DataGate>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/cards" element={<CardsPage />} />
                <Route path="/wallet" element={<WalletPage />} />
                <Route path="/benefits" element={<BenefitsPage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/best" element={<BestCardPage />} />
                <Route path="/merchants" element={<MerchantsPage />} />
                <Route path="/card/:id" element={<CardDetailPage />} />
                <Route path="/about" element={<Content.about />} />
                <Route path="/privacy" element={<Content.privacy />} />
                <Route path="/methodology" element={<Content.methodology />} />
                <Route path="/faq" element={<Content.faq />} />
                <Route path="/disclaimer" element={<Content.disclaimer />} />
                {toolRoutes.map(t => <Route key={t.path} path={t.path} element={<t.Component />} />)}
                <Route path="*" element={<div className="stack"><h1>Page not found</h1><p><Link to="/">Back to home</Link></p></div>} />
              </Routes>
            </DataGate>
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}
