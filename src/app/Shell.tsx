import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Moon, PanelLeftClose, PanelLeftOpen, Search, ShieldCheck, Sun } from 'lucide-react';
import { useWallet } from '../lib/useWallet';
import { cx } from '../ui/cx';
import { MORE_NAV, TABS, activeTab, docTitle, sectionTitle } from './nav';
import { useTheme } from './theme';

const PaletteHost = lazy(() => import('./PaletteHost'));
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="brand" aria-label="Laabh home">
      <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" className="bm-bg" /><path d="M11 8.5v15h10.5" className="bm-l" /><circle cx="22" cy="10.5" r="2.6" className="bm-dot" /></svg>
      {!compact && <span className="brand-word">Laabh</span>}
    </Link>
  );
}

function SearchButton({ onOpen, wide }: { onOpen: () => void; wide?: boolean }) {
  return wide ? (
    <button type="button" className="search-trigger" onClick={onOpen} aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}>
      <Search size={18} aria-hidden="true" /><span className="grow">Search cards, stores, pages</span><kbd className="ui-kbd" aria-hidden="true">{isMac ? '⌘' : 'Ctrl'} K</kbd>
    </button>
  ) : (
    <button type="button" className="ui-iconbtn is-ghost" aria-label="Search" onClick={onOpen}><Search size={20} aria-hidden="true" /></button>
  );
}

function ThemeButton() {
  const [theme, toggle] = useTheme();
  return (
    <button type="button" className="ui-iconbtn is-ghost" onClick={toggle} aria-label={theme === 'dark' ? 'Use light colors' : 'Use dark colors'}>
      {theme === 'dark' ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
    </button>
  );
}

function SavedStatus({ compact }: { compact?: boolean }) {
  const { wallet } = useWallet();
  const n = wallet.cardIds.length;
  return (
    <Link to="/backup" className={cx('saved-status', compact && 'is-compact')} aria-label={compact ? 'Save a backup' : undefined}>
      <span className="ss-icon" aria-hidden="true"><ShieldCheck size={18} /></span>
      {!compact && <span className="grow"><span className="ss-title">{n ? 'Saved on this device' : 'Stays on this device'}</span><span className="ss-sub">Save a backup</span></span>}
    </Link>
  );
}

function Sidebar({ railOpen, setRailOpen }: { railOpen: boolean; setRailOpen: (v: boolean) => void }) {
  const { pathname } = useLocation();
  const active = activeTab(pathname);
  return (
    <aside className={cx('sidebar', railOpen && 'is-open')} aria-label="Sidebar">
      <div className="sb-head">
        <Logo />
        <button type="button" className="ui-iconbtn is-ghost rail-toggle" aria-label={railOpen ? 'Make the menu smaller' : 'Show the full menu'} aria-expanded={railOpen} onClick={() => setRailOpen(!railOpen)}>
          {railOpen ? <PanelLeftClose size={20} aria-hidden="true" /> : <PanelLeftOpen size={20} aria-hidden="true" />}
        </button>
      </div>
      <nav className="sb-nav" aria-label="Main">
        <ul>
          {TABS.map(t => (
            <li key={t.to} className={t.to === '/more' ? 'sb-more-tab' : undefined}>
              <Link to={t.to} className="sb-link" aria-current={active === t.to ? 'page' : undefined} onClick={() => setRailOpen(false)}>
                <t.icon size={20} aria-hidden="true" /><span className="sb-label">{t.label}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="sb-group" id="sb-more">More tools</p>
        <ul aria-labelledby="sb-more" className="sb-secondary">
          {MORE_NAV.map(t => (
            <li key={t.to}><NavLink to={t.to} className="sb-link is-secondary" onClick={() => setRailOpen(false)}><t.icon size={18} aria-hidden="true" /><span className="sb-label">{t.short ?? t.label}</span></NavLink></li>
          ))}
        </ul>
      </nav>
      <div className="sb-foot">
        <SavedStatus />
      </div>
    </aside>
  );
}

function TopBar({ onSearch, scrolled }: { onSearch: () => void; scrolled: boolean }) {
  const { pathname } = useLocation();
  const title = sectionTitle(pathname);
  return (
    <header className={cx('topbar', scrolled && 'is-scrolled')}>
      <div className="tb-inner">
        <span className="tb-logo"><Logo /></span>
        <span className="tb-title" aria-hidden="true">{title}</span>
        <div className="tb-actions">
          <span className="tb-search-wide"><SearchButton onOpen={onSearch} wide /></span>
          <span className="tb-search-icon"><SearchButton onOpen={onSearch} /></span>
          <ThemeButton />
        </div>
      </div>
    </header>
  );
}

function TabBar() {
  const { pathname } = useLocation();
  const active = activeTab(pathname);
  return (
    <nav className="tabbar" aria-label="Main">
      <ul>
        {TABS.map(t => (
          <li key={t.to}><Link to={t.to} aria-current={active === t.to ? 'page' : undefined}>
            <span className="tab-pill" aria-hidden="true"><t.icon size={22} strokeWidth={active === t.to ? 2.2 : 1.8} /></span><span className="tab-label">{t.label}</span>
          </Link></li>
        ))}
      </ul>
    </nav>
  );
}

/** Per-route document titles (cards / answers set their own). */
function useRouteTitle() {
  const { pathname } = useLocation();
  useEffect(() => { const t = docTitle(pathname); if (t) document.title = t; }, [pathname]);
}

/**
 * App frame: desktop sidebar + top bar (≥1024px), tablet rail (768–1023px), phone header that condenses on scroll + bottom tab bar.
 * ⌘K / Ctrl+K opens the command palette (lazy-loaded).
 */
export function Shell({ children, footer, banner }: { children: ReactNode; footer?: ReactNode; banner?: ReactNode }) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteLoaded, setPaletteLoaded] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useRouteTitle();
  const openPalette = () => { setPaletteLoaded(true); setPaletteOpen(true); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteLoaded(true); setPaletteOpen(o => !o); } };
    const onScroll = () => setScrolled(window.scrollY > 24);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { document.removeEventListener('keydown', onKey); window.removeEventListener('scroll', onScroll); };
  }, []);
  return (
    <div className={cx('app', railOpen && 'rail-open')}>
      <a className="skip" href="#main">Skip to content</a>
      <TabBar />
      <Sidebar railOpen={railOpen} setRailOpen={setRailOpen} />
      {railOpen && <div className="rail-scrim" aria-hidden="true" onClick={() => setRailOpen(false)} />}
      <div className="app-col">
        <TopBar onSearch={openPalette} scrolled={scrolled} />
        {banner}
        <main id="main" tabIndex={-1}>
          <div className="wrap">{children}</div>
        </main>
        {footer}
      </div>
      {paletteLoaded && <Suspense fallback={null}><PaletteHost open={paletteOpen} onClose={() => setPaletteOpen(false)} /></Suspense>}
    </div>
  );
}
