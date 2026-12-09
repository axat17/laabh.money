import { lazy, Suspense, useEffect, useId, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Button, Layout, Tooltip } from 'antd';
import { CloudCheck, CloudOff, Moon, Search, ShieldCheck, Sun, UserRound } from 'lucide-react';
import { authEnabled } from '../lib/auth/config';
import { useAuth } from '../lib/auth/useAuth';
import { useSync } from '../lib/sync';
import { useWallet } from '../lib/useWallet';
import { useTheme } from '../theme/mode';
import { MORE_NAV, TABS, activeTab, docTitle, sectionTitle } from './nav';

const PaletteHost = lazy(() => import('./PaletteHost'));
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const ICON = { strokeWidth: 1.6, 'aria-hidden': true } as const;

/** Monogram "P" with a wing and compass needle, gold on navy (same art as public/icons/icon.svg). */
export function LogoMark({ size = 36 }: { size?: number }) {
  // Unique gradient ids: a hidden copy (display:none sidebar) would otherwise blank out the visible one.
  const u = useId().replace(/:/g, '');
  const bg = `pp-lg-bg${u}`, gold = `pp-lg-gold${u}`;
  return (
    <svg className="pp-logo-mark" width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#18284F" /><stop offset="1" stopColor="#0B1426" /></linearGradient>
        <linearGradient id={gold} gradientUnits="userSpaceOnUse" x1="120" y1="96" x2="400" y2="420"><stop offset="0" stopColor="#F3E0AE" /><stop offset=".5" stopColor="#C9A45C" /><stop offset="1" stopColor="#9E7B35" /></linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill={`url(#${bg})`} />
      <circle cx="256" cy="256" r="190" fill="none" stroke={`url(#${gold})`} strokeOpacity=".5" strokeWidth="8" />
      <path d="M398 114 L372 150 L364 142Z" fill={`url(#${gold})`} />
      <path d="M236 150h58a72 72 0 0 1 0 144h-58" fill="none" stroke={`url(#${gold})`} strokeWidth="40" />
      <rect x="212" y="130" width="44" height="248" fill={`url(#${gold})`} />
      <rect x="180" y="366" width="108" height="14" rx="3" fill={`url(#${gold})`} />
      <path d="M206 232 L108 250 L206 258Z M206 268 L130 288 L206 292Z M206 304 L152 324 L206 326Z" fill={`url(#${gold})`} />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="pp-logo" aria-label="PerkPilot home">
      <LogoMark />
      {!compact && <span className="pp-logo-word">PerkPilot</span>}
    </Link>
  );
}

function ThemeButton() {
  const [theme, toggle] = useTheme();
  const label = theme === 'dark' ? 'Use light colors' : 'Use dark colors';
  return <Button type="text" shape="circle" className="pp-iconbtn" onClick={toggle} aria-label={label} icon={theme === 'dark' ? <Sun size={20} {...ICON} /> : <Moon size={20} {...ICON} />} />;
}

function SearchTrigger({ onOpen }: { onOpen: () => void }) {
  return (
    <>
      <button type="button" className="pp-search-trigger" onClick={onOpen} aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}>
        <Search size={18} {...ICON} /><span className="grow">Search cards, stores, pages</span><kbd aria-hidden="true">{isMac ? '⌘' : 'Ctrl'} K</kbd>
      </button>
      <Button type="text" shape="circle" className="pp-iconbtn pp-search-icon" aria-label="Search" onClick={onOpen} icon={<Search size={20} {...ICON} />} />
    </>
  );
}

/** Bottom of the sidebar: sync status when accounts exist, else "saved on this device". */
function AccountChip({ compact }: { compact?: boolean }) {
  const { wallet } = useWallet();
  const auth = useAuth();
  const sync = useSync();
  if (authEnabled && auth.user) {
    const ok = sync.status === 'synced' || sync.status === 'syncing' || sync.status === 'idle';
    const status = sync.status === 'syncing' ? 'Saving…' : sync.status === 'offline' ? 'Offline — will sync later' : sync.status === 'error' ? 'Sync paused' : 'Synced';
    return (
      <Link to="/account" className="pp-chip" aria-label={compact ? `My account: ${status}` : undefined}>
        <span className="pp-chip-avatar" aria-hidden="true">{(auth.user.email ?? '?').slice(0, 1).toUpperCase()}</span>
        {!compact && <span className="grow"><span className="pp-chip-title">{auth.user.email}</span><span className={`pp-chip-sub${ok ? ' is-ok' : ''}`}>{ok ? <CloudCheck size={14} {...ICON} /> : <CloudOff size={14} {...ICON} />}{status}</span></span>}
      </Link>
    );
  }
  if (authEnabled) {
    return (
      <Link to="/account" className="pp-chip" aria-label={compact ? 'Sign in to sync' : undefined}>
        <span className="pp-chip-icon" aria-hidden="true"><UserRound size={18} strokeWidth={1.6} /></span>
        {!compact && <span className="grow"><span className="pp-chip-title">Sign in to sync</span><span className="pp-chip-sub">Your cards on every device</span></span>}
      </Link>
    );
  }
  return (
    <Link to="/backup" className="pp-chip" aria-label={compact ? 'Save a backup' : undefined}>
      <span className="pp-chip-icon" aria-hidden="true"><ShieldCheck size={18} strokeWidth={1.6} /></span>
      {!compact && <span className="grow"><span className="pp-chip-title">{wallet.cardIds.length ? 'Saved on this device' : 'Stays on this device'}</span><span className="pp-chip-sub">Save a backup</span></span>}
    </Link>
  );
}

function Sidebar() {
  const { pathname } = useLocation();
  const active = activeTab(pathname);
  return (
    <Layout.Sider className="pp-sider" width={264} theme="dark" aria-label="Sidebar">
      <div className="pp-sider-head"><Logo /></div>
      <nav className="pp-sider-nav" aria-label="Main">
        <ul className="pp-nav-main">
          {TABS.map(t => (
            <li key={t.to} className={t.to === '/more' ? 'is-more-tab' : undefined}>
              <Tooltip title={t.label} placement="right" rootClassName="pp-rail-tip">
                <Link to={t.to} className="pp-nav-link" aria-current={active === t.to ? 'page' : undefined}>
                  <t.icon size={20} strokeWidth={active === t.to ? 1.9 : 1.6} aria-hidden="true" /><span className="pp-nav-label">{t.label}</span>
                </Link>
              </Tooltip>
            </li>
          ))}
        </ul>
        <div className="pp-nav-more">
          <p className="pp-nav-group" id="sb-more">More</p>
          <ul aria-labelledby="sb-more">
            {MORE_NAV.map(t => (
              <li key={t.to}><NavLink to={t.to} className="pp-nav-link is-secondary"><t.icon size={18} strokeWidth={1.6} aria-hidden="true" /><span className="pp-nav-label">{t.short ?? t.label}</span></NavLink></li>
            ))}
          </ul>
        </div>
      </nav>
      <div className="pp-sider-foot"><span className="pp-chip-full"><AccountChip /></span><span className="pp-chip-rail"><AccountChip compact /></span></div>
    </Layout.Sider>
  );
}

function TopBar({ onSearch, scrolled }: { onSearch: () => void; scrolled: boolean }) {
  const { pathname } = useLocation();
  return (
    <Layout.Header className={`topbar${scrolled ? ' is-scrolled' : ''}`}>
      <span className="tb-logo"><Logo /></span>
      <span className="tb-title" aria-hidden="true">{sectionTitle(pathname)}</span>
      <div className="tb-actions">
        <SearchTrigger onOpen={onSearch} />
        <ThemeButton />
        {authEnabled && <Link to="/account" className="pp-iconbtn tb-account" aria-label="My account"><UserRound size={20} {...ICON} /></Link>}
      </div>
    </Layout.Header>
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
            <span className="tab-pill" aria-hidden="true"><t.icon size={22} strokeWidth={active === t.to ? 1.9 : 1.6} /></span><span className="tab-label">{t.label}</span>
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
 * App frame (antd Layout): navy sidebar ≥1024px, icon rail 768–1023px, phone header + bottom tab bar below 768px.
 * Bars are opaque. ⌘K / Ctrl+K opens the command palette (lazy-loaded).
 */
export function Shell({ children, footer, banner }: { children: ReactNode; footer?: ReactNode; banner?: ReactNode }) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteLoaded, setPaletteLoaded] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useRouteTitle();
  const openPalette = () => { setPaletteLoaded(true); setPaletteOpen(true); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteLoaded(true); setPaletteOpen(o => !o); } };
    const onScroll = () => setScrolled(window.scrollY > 8);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { document.removeEventListener('keydown', onKey); window.removeEventListener('scroll', onScroll); };
  }, []);
  return (
    <div className="app">
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <Layout className="pp-layout" hasSider>
        <Sidebar />
        <Layout className="app-col">
          <TopBar onSearch={openPalette} scrolled={scrolled} />
          {banner}
          <div className="app-content">
            <main id="main" tabIndex={-1}><div className="wrap">{children}</div></main>
          </div>
          {footer}
        </Layout>
      </Layout>
      <TabBar />
      {paletteLoaded && <Suspense fallback={null}><PaletteHost open={paletteOpen} onClose={() => setPaletteOpen(false)} /></Suspense>}
    </div>
  );
}
