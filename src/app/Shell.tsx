// App frame, all stock Ionic: a sidebar on wide screens (a slide-in menu on phones), a top bar, the page, and the phone's tab bar.
// Cmd/Ctrl+K opens search (lazy-loaded).
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { IonApp, IonButtons, IonContent, IonFooter, IonHeader, IonMenu, IonSplitPane, IonTitle, IonToolbar } from '@ionic/react';
import { Logo } from '../components/Logo';
import { authEnabled } from '../lib/auth/config';
import { useAuth } from '../lib/auth/useAuth';
import { useSync } from '../lib/sync';
import { useWallet } from '../lib/useWallet';
import { useTheme } from '../theme/mode';
import { useLanding } from '../features/landing/useLanding';
import { Button, IconButton, List, ListButton, ListIcon, ListText, useWide } from '../ui';
import { ArrowBackIcon, CloudDoneIcon, CloudOffIcon, DarkModeIcon, LightModeIcon, MenuIcon, PersonIcon, SearchIcon, ShieldIcon } from '../ui/icons';
import { TabBar } from './TabBar';
import { TABS, activeTab, docTitle, sectionTitle } from './nav';

const PaletteHost = lazy(() => import('./PaletteHost'));
const NavMenu = lazy(() => import('./NavMenu'));
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

function ThemeButton() {
  const [theme, toggle] = useTheme();
  return <IconButton onClick={toggle} aria-label={theme === 'dark' ? 'Use light colors' : 'Use dark colors'}>{theme === 'dark' ? <LightModeIcon /> : <DarkModeIcon />}</IconButton>;
}

/** Bottom of the menu: account status when accounts exist, else "saved on this device". */
function AccountRow({ onNavigate }: { onNavigate?: () => void }) {
  const { wallet } = useWallet();
  const auth = useAuth();
  const sync = useSync();
  let to = '/backup', icon = <ShieldIcon />, title = wallet.cardIds.length ? 'Saved on this device' : 'Stays on this device', sub = 'Save a backup';
  if (authEnabled && auth.user) {
    const ok = sync.status === 'synced' || sync.status === 'syncing' || sync.status === 'idle';
    to = '/account'; title = auth.user.email ?? 'My account';
    sub = sync.status === 'syncing' ? 'Saving…' : sync.status === 'offline' ? 'Offline — will sync later' : sync.status === 'error' ? 'Sync paused' : 'Synced';
    icon = ok ? <CloudDoneIcon /> : <CloudOffIcon />;
  } else if (authEnabled) { to = '/account'; icon = <PersonIcon />; title = 'Sign in to sync'; sub = 'Your cards on every device'; }
  return <List><ListButton to={to} onClick={onNavigate} detail={false}><ListIcon>{icon}</ListIcon><ListText primary={title} secondary={sub} bold /></ListButton></List>;
}

/** Per-route document titles (cards / answers set their own). */
function useRouteTitle() {
  const { pathname } = useLocation();
  useEffect(() => { const t = docTitle(pathname); if (t) document.title = t; }, [pathname]);
}

export function Shell({ children, footer, banner }: { children: ReactNode; footer?: ReactNode; banner?: ReactNode }) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteLoaded, setPaletteLoaded] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const wide = useWide();
  const { pathname } = useLocation();
  const landing = useLanding();
  const auth = useAuth();
  const menu = useRef<HTMLIonMenuElement>(null);
  const content = useRef<HTMLIonContentElement>(null);
  useRouteTitle();
  // Every page opens at the top (answers on "Which card?" scroll themselves into view).
  useEffect(() => { if (!pathname.startsWith('/which-card/')) void content.current?.scrollToTop?.(0); setScrolled(false); }, [pathname]);
  // Phones: pages below a tab get a back arrow. It goes back in the app, or up to the tab when the page was opened from a link.
  const nav = useNavigate();
  const parent = TABS.some(t => t.to === pathname) ? null : activeTab(pathname);
  const goBack = () => { if ((window.history.state as { idx?: number } | null)?.idx) nav(-1); else nav(parent ?? '/', { replace: true }); };
  const openPalette = () => { setPaletteLoaded(true); setPaletteOpen(true); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteLoaded(true); setPaletteOpen(o => !o); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const closeMenu = () => { void menu.current?.close?.(); };
  return (
    <IonApp>
      <a href="#main" className="skip" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <IonSplitPane contentId="page" when="lg" disabled={landing}>
        <IonMenu contentId="page" ref={menu} disabled={landing} swipeGesture={!wide} aria-label="Menu">
          <IonHeader><IonToolbar><IonTitle><Logo /></IonTitle></IonToolbar></IonHeader>
          <IonContent><Suspense fallback={null}><NavMenu onNavigate={closeMenu} /></Suspense></IonContent>
          <IonFooter><AccountRow onNavigate={closeMenu} /></IonFooter>
        </IonMenu>
        <div className="ion-page" id="page">
          <IonHeader translucent>
            <IonToolbar>
              <IonButtons slot="start">
                {landing ? <span className="ion-padding-horizontal"><Logo /></span> : wide ? null : parent
                  ? <IconButton aria-label="Go to the previous page" onClick={goBack}><ArrowBackIcon /></IconButton>
                  : <IconButton aria-label="Menu" onClick={() => { void menu.current?.open?.(); }}><MenuIcon /></IconButton>}
              </IonButtons>
              {/* As on iPhone: the page's big title comes first; this small one takes over once you scroll. */}
              {!landing && <IonTitle aria-hidden="true" style={{ opacity: scrolled ? 1 : 0, transition: 'opacity .2s' }}>{sectionTitle(pathname)}</IonTitle>}
              <IonButtons slot="end">
                {!landing && (wide
                  ? <Button onClick={openPalette} aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'} startIcon={<SearchIcon />}>Search</Button>
                  : <IconButton aria-label="Search" onClick={openPalette}><SearchIcon /></IconButton>)}
                <ThemeButton />
                {landing ? authEnabled && !auth.user && <Button to="/account">Sign in</Button> : authEnabled && <IconButton to="/account" aria-label="My account"><PersonIcon /></IconButton>}
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent fullscreen ref={content} scrollEvents onIonScroll={e => setScrolled(e.detail.scrollTop > 48)}>
            {banner}
            <div id="main" tabIndex={-1}>{children}</div>
            {footer}
          </IonContent>
          {!wide && !landing && <TabBar />}
        </div>
      </IonSplitPane>
      {paletteLoaded && <Suspense fallback={null}><PaletteHost open={paletteOpen} onClose={() => setPaletteOpen(false)} /></Suspense>}
    </IonApp>
  );
}
