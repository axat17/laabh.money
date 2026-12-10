// App frame: sidebar (grouped Home / Tools / Money) on desktop, icon rail on tablets, top bar + bottom tab bar on phones.
// ⌘K / Ctrl+K opens the command palette (lazy-loaded). Colours come from the tokens in src/styles/theme.css.
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CloudCheck, CloudOff, Menu as MenuIcon, Moon, Search, ShieldCheck, Sun, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Logo } from '../components/Logo';
import { Button, Grid } from '../components/kit';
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
const ICON = { size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const;
const longDate = () => new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

function ThemeButton() {
  const [theme, toggle] = useTheme();
  return <Button type="text" onClick={toggle} aria-label={theme === 'dark' ? 'Use light colors' : 'Use dark colors'} icon={theme === 'dark' ? <Sun {...ICON} /> : <Moon {...ICON} />} className="size-11 px-0" />;
}

/** Bottom of the sidebar: sync status when accounts exist, else "saved on this device". */
function AccountChip({ compact }: { compact?: boolean }) {
  const { wallet } = useWallet();
  const auth = useAuth();
  const sync = useSync();
  let to = '/backup', icon = <ShieldCheck size={18} aria-hidden="true" />, title = wallet.cardIds.length ? 'Saved on this device' : 'Stays on this device', sub = 'Save a backup', label = 'Save a backup';
  if (authEnabled && auth.user) {
    const ok = sync.status === 'synced' || sync.status === 'syncing' || sync.status === 'idle';
    to = '/account'; title = auth.user.email ?? 'My account';
    sub = sync.status === 'syncing' ? 'Saving…' : sync.status === 'offline' ? 'Offline — will sync later' : sync.status === 'error' ? 'Sync paused' : 'Synced';
    icon = ok ? <CloudCheck size={18} aria-hidden="true" /> : <CloudOff size={18} aria-hidden="true" />; label = `My account: ${sub}`;
  } else if (authEnabled) { to = '/account'; icon = <UserRound size={18} aria-hidden="true" />; title = 'Sign in to sync'; sub = 'Your cards on every device'; label = 'Sign in to sync'; }
  return (
    <Link to={to} aria-label={compact ? label : undefined} className="m-3 flex min-h-12 items-center gap-3 rounded-xl border bg-background p-2 no-underline hover:bg-accent" style={compact ? { justifyContent: 'center' } : undefined}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-brand-text">{icon}</span>
      {!compact && <span className="flex min-w-0 flex-col"><span className="truncate text-sm font-semibold">{title}</span><span className="truncate text-xs text-muted-foreground">{sub}</span></span>}
    </Link>
  );
}

function TabBar() {
  const { pathname } = useLocation();
  const active = activeTab(pathname);
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <ul className="m-0 flex list-none p-0">
        {TABS.map(t => {
          const on = active === t.to;
          return (
            <li key={t.to} className="flex-1">
              <Link to={t.to} aria-current={on ? 'page' : undefined} className={cn('flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-xs no-underline', on ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
                <span className={cn('flex h-7 w-12 items-center justify-center rounded-full transition-colors', on && 'bg-nav-active')}><t.icon size={20} strokeWidth={on ? 2.25 : 1.75} aria-hidden="true" className={on ? 'text-brand-text' : undefined} /></span>{t.label}
              </Link>
            </li>
          );
        })}
      </ul>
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
  const { pathname } = useLocation();
  useRouteTitle();
  const openPalette = () => { setPaletteLoaded(true); setPaletteOpen(true); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteLoaded(true); setPaletteOpen(o => !o); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="flex min-h-screen">
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      {!phone && (
        <aside aria-label="Sidebar" className="sticky top-0 flex h-screen shrink-0 flex-col border-e bg-card" style={{ width: tablet ? 80 : 272 }}>
          <div className={cn('flex h-16 items-center', tablet ? 'justify-center' : 'px-5')}><Logo compact={tablet} /></div>
          <Suspense fallback={<div className="flex-1" />}><NavMenu compact={tablet} /></Suspense>
          <AccountChip compact={tablet} />
        </aside>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur md:px-8">
          {phone && <>
            <Button type="text" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)} icon={<MenuIcon {...ICON} />} className="-ms-2 size-11 px-0" />
            <Logo wordmarkClassName="max-[400px]:sr-only" />
          </>}
          {!phone && <span className="truncate text-sm text-muted-foreground">{pathname === '/' ? longDate() : sectionTitle(pathname)}</span>}
          <div className="ms-auto flex items-center gap-1">
            {!phone
              ? <Button onClick={openPalette} aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'} icon={<Search {...ICON} />} className="justify-start text-muted-foreground" style={{ minWidth: tablet ? undefined : 288 }}>
                  <span className="flex-1 text-start">Search cards, stores, pages</span>{!tablet && <kbd aria-hidden="true" className="rounded border bg-muted px-1.5 text-xs font-sans">{isMac ? '⌘' : 'Ctrl'} K</kbd>}
                </Button>
              : <Button type="text" aria-label="Search" onClick={openPalette} icon={<Search {...ICON} />} className="size-11 px-0" />}
            <ThemeButton />
            {authEnabled && <Link to="/account" aria-label="My account" title="My account" className="inline-flex size-11 items-center justify-center rounded-lg text-foreground hover:bg-accent"><UserRound {...ICON} /></Link>}
          </div>
        </header>
        {banner}
        <main id="main" tabIndex={-1} className="flex-1 px-4 pt-4 pb-6 md:px-8 md:pt-8 md:pb-10">
          <div className="mx-auto max-w-[1120px]">{children}</div>
        </main>
        {footer}
        {phone && <div style={{ height: 72 }} aria-hidden="true" />}
      </div>
      {phone && <TabBar />}
      {phone && menuOpen && <Suspense fallback={null}><NavDrawer open={menuOpen} onClose={() => setMenuOpen(false)}><AccountChip /></NavDrawer></Suspense>}
      {paletteLoaded && <Suspense fallback={null}><PaletteHost open={paletteOpen} onClose={() => setPaletteOpen(false)} /></Suspense>}
    </div>
  );
}
