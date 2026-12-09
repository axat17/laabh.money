// App frame on stock antd Layout: Sider + Menu on desktop, collapsed Sider on tablet, Drawer menu + bottom tab bar on phones.
// ⌘K / Ctrl+K opens the command palette (lazy-loaded).
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Avatar, Button, Flex, Grid, Layout, theme } from 'antd';
import { CloudCheck, CloudOff, Menu as MenuIcon, Moon, Search, ShieldCheck, Sun, UserRound } from 'lucide-react';
import { Logo } from '../components/Logo';
import { authEnabled } from '../lib/auth/config';
import { useAuth } from '../lib/auth/useAuth';
import { useSync } from '../lib/sync';
import { useWallet } from '../lib/useWallet';
import { useTheme } from '../theme/mode';
import { TABS, activeTab, docTitle, sectionTitle } from './nav';

const PaletteHost = lazy(() => import('./PaletteHost'));
const NavMenu = lazy(() => import('./NavMenu'));
const NavDrawer = lazy(() => import('./NavMenu').then(m => ({ default: m.NavDrawer })));
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const ICON = { size: 18, strokeWidth: 1.75, 'aria-hidden': true } as const;

function ThemeButton() {
  const [theme, toggle] = useTheme();
  return <Button type="text" onClick={toggle} aria-label={theme === 'dark' ? 'Use light colors' : 'Use dark colors'} icon={theme === 'dark' ? <Sun {...ICON} /> : <Moon {...ICON} />} />;
}

/** Bottom of the sidebar: sync status when accounts exist, else "saved on this device". */
function AccountChip({ compact }: { compact?: boolean }) {
  const { wallet } = useWallet();
  const auth = useAuth();
  const sync = useSync();
  let to = '/backup', icon = <ShieldCheck size={16} aria-hidden="true" />, title = wallet.cardIds.length ? 'Saved on this device' : 'Stays on this device', sub = 'Save a backup', label = 'Save a backup';
  if (authEnabled && auth.user) {
    const ok = sync.status === 'synced' || sync.status === 'syncing' || sync.status === 'idle';
    to = '/account'; title = auth.user.email ?? 'My account';
    sub = sync.status === 'syncing' ? 'Saving…' : sync.status === 'offline' ? 'Offline — will sync later' : sync.status === 'error' ? 'Sync paused' : 'Synced';
    icon = ok ? <CloudCheck size={16} aria-hidden="true" /> : <CloudOff size={16} aria-hidden="true" />; label = `My account: ${sub}`;
  } else if (authEnabled) { to = '/account'; icon = <UserRound size={16} aria-hidden="true" />; title = 'Sign in to sync'; sub = 'Your cards on every device'; label = 'Sign in to sync'; }
  return (
    <Link to={to} aria-label={compact ? label : undefined} style={{ display: 'block', padding: 12, textDecoration: 'none' }}>
      <Flex align="center" gap={10} justify={compact ? 'center' : undefined}>
        <Avatar size={32} icon={icon} />
        {!compact && <Flex vertical style={{ minWidth: 0 }}><span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span><span style={{ fontSize: 12, color: 'var(--pp-color-text-secondary)' }}>{sub}</span></Flex>}
      </Flex>
    </Link>
  );
}

function TabBar() {
  const { pathname } = useLocation();
  const active = activeTab(pathname);
  const { token } = theme.useToken();
  return (
    <nav aria-label="Main" style={{ position: 'fixed', insetInline: 0, bottom: 0, zIndex: 20, background: token.colorBgContainer, borderTop: `1px solid ${token.colorSplit}`, paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <Flex component="ul" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {TABS.map(t => {
          const on = active === t.to;
          return (
            <li key={t.to} style={{ flex: 1 }}>
              <Link to={t.to} aria-current={on ? 'page' : undefined} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '8px 2px', fontSize: 12, textDecoration: 'none', color: on ? token.colorPrimary : token.colorTextSecondary, fontWeight: on ? 600 : 400 }}>
                <t.icon size={20} strokeWidth={on ? 2 : 1.75} aria-hidden="true" />{t.label}
              </Link>
            </li>
          );
        })}
      </Flex>
    </nav>
  );
}

/** Per-route document titles (cards / answers set their own). */
function useRouteTitle() {
  const { pathname } = useLocation();
  useEffect(() => { const t = docTitle(pathname); if (t) document.title = t; }, [pathname]);
}

export function Shell({ children, footer, banner }: { children: ReactNode; footer?: ReactNode; banner?: ReactNode }) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteLoaded, setPaletteLoaded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const screens = Grid.useBreakpoint();
  const phone = !screens.md, tablet = !!screens.md && !screens.lg;
  const { token } = theme.useToken();
  const { pathname } = useLocation();
  useRouteTitle();
  const openPalette = () => { setPaletteLoaded(true); setPaletteOpen(true); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteLoaded(true); setPaletteOpen(o => !o); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  return (
    <Layout hasSider={!phone} style={{ minHeight: '100vh' }}>
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      {!phone && (
        <Layout.Sider width={240} collapsedWidth={64} collapsed={tablet} trigger={null} aria-label="Sidebar"
          style={{ position: 'sticky', top: 0, height: '100vh', borderInlineEnd: `1px solid ${token.colorSplit}` }}>
          <Flex vertical style={{ height: '100%' }}>
            <div style={{ padding: tablet ? '16px 18px' : 16 }}><Logo compact={tablet} /></div>
            <Suspense fallback={<div style={{ flex: 1 }} />}><NavMenu /></Suspense>
            <AccountChip compact={tablet} />
          </Flex>
        </Layout.Sider>
      )}
      <Layout>
        <Layout.Header style={{ position: 'sticky', top: 0, zIndex: 10, borderBottom: `1px solid ${token.colorSplit}`, display: 'flex', alignItems: 'center', gap: 8 }}>
          {phone && <>
            <Button type="text" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)} icon={<MenuIcon {...ICON} />} />
            <Logo />
          </>}
          {!phone && <span aria-hidden="true" style={{ fontSize: 16, fontWeight: 600 }}>{sectionTitle(pathname)}</span>}
          <Flex gap={4} align="center" style={{ marginInlineStart: 'auto' }}>
            {!phone
              ? <Button onClick={openPalette} aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'} icon={<Search {...ICON} />} style={{ minWidth: tablet ? undefined : 260, justifyContent: 'flex-start' }}>
                  <span style={{ flex: 1, textAlign: 'start' }}>Search cards, stores, pages</span>{!tablet && <span aria-hidden="true" style={{ fontSize: 12, color: 'var(--pp-color-text-secondary)' }}>{isMac ? '⌘' : 'Ctrl'} K</span>}
                </Button>
              : <Button type="text" aria-label="Search" onClick={openPalette} icon={<Search {...ICON} />} />}
            <ThemeButton />
            {authEnabled && <Link to="/account" aria-label="My account" title="My account" style={{ display: 'inline-flex', padding: '0 8px', color: 'inherit' }}><UserRound {...ICON} /></Link>}
          </Flex>
        </Layout.Header>
        {banner}
        <Layout.Content style={{ padding: phone ? '16px 16px 24px' : 24 }}>
          <main id="main" tabIndex={-1} style={{ maxWidth: 1120, margin: '0 auto' }}>{children}</main>
        </Layout.Content>
        {footer}
        {phone && <div style={{ height: 64 }} aria-hidden="true" />}
      </Layout>
      {phone && <TabBar />}
      {phone && menuOpen && <Suspense fallback={null}><NavDrawer open={menuOpen} onClose={() => setMenuOpen(false)}><AccountChip /></NavDrawer></Suspense>}
      {paletteLoaded && <Suspense fallback={null}><PaletteHost open={paletteOpen} onClose={() => setPaletteOpen(false)} /></Suspense>}
    </Layout>
  );
}
