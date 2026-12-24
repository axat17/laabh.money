// App frame: permanent drawer (grouped Home / Tools / Money) on desktop; top app bar + bottom navigation + a temporary drawer on phones.
// Cmd/Ctrl+K opens the command palette (lazy-loaded). All styling comes from the MUI theme (src/theme/theme.ts).
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import AppBar from '@mui/material/AppBar';
import BottomNavigation from '@mui/material/BottomNavigation';
import BottomNavigationAction from '@mui/material/BottomNavigationAction';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme as useMuiTheme } from '@mui/material/styles';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CloudDoneIcon from '@mui/icons-material/CloudDone';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import DarkModeIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeIcon from '@mui/icons-material/LightModeOutlined';
import MenuIcon from '@mui/icons-material/Menu';
import PersonIcon from '@mui/icons-material/PersonOutlined';
import SearchIcon from '@mui/icons-material/Search';
import ShieldIcon from '@mui/icons-material/VerifiedUserOutlined';
import { Logo } from '../components/Logo';
import { authEnabled } from '../lib/auth/config';
import { useAuth } from '../lib/auth/useAuth';
import { useSync } from '../lib/sync';
import { useWallet } from '../lib/useWallet';
import { useTheme } from '../theme/mode';
import { useLanding } from '../features/landing/useLanding';
import { TABS, activeTab, docTitle, sectionTitle } from './nav';

const PaletteHost = lazy(() => import('./PaletteHost'));
const NavMenu = lazy(() => import('./NavMenu'));
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const longDate = () => new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const DRAWER = 264;

function ThemeButton() {
  const [theme, toggle] = useTheme();
  return <IconButton onClick={toggle} aria-label={theme === 'dark' ? 'Use light colors' : 'Use dark colors'}>{theme === 'dark' ? <LightModeIcon /> : <DarkModeIcon />}</IconButton>;
}

/** Bottom of the drawer: sync status when accounts exist, else "saved on this device". */
function AccountChip({ onNavigate }: { onNavigate?: () => void }) {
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
  return (
    <ListItemButton component={RouterLink} to={to} onClick={onNavigate} sx={{ m: 1, borderRadius: 1, border: 1, borderColor: 'divider', flexGrow: 0 }}>
      <ListItemIcon sx={{ minWidth: 40 }}>{icon}</ListItemIcon>
      <ListItemText primary={title} secondary={sub} slotProps={{ primary: { noWrap: true, sx: { fontWeight: 600 } }, secondary: { noWrap: true } }} />
    </ListItemButton>
  );
}

function DrawerBody({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Toolbar><Logo /></Toolbar>
      <Box sx={{ flex: 1, overflowY: 'auto' }}><Suspense fallback={null}><NavMenu onNavigate={onNavigate} /></Suspense></Box>
      <AccountChip onNavigate={onNavigate} />
    </Box>
  );
}

function TabBar() {
  const { pathname } = useLocation();
  const active = activeTab(pathname);
  return (
    <Paper component="nav" aria-label="Main" square sx={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 'appBar', borderTop: 1, borderColor: 'divider', pb: 'env(safe-area-inset-bottom)' }}>
      <BottomNavigation showLabels value={active}>
        {TABS.map(t => <BottomNavigationAction key={t.to} value={t.to} component={RouterLink} to={t.to} label={t.label} icon={<t.icon />} aria-current={active === t.to ? 'page' : undefined} />)}
      </BottomNavigation>
    </Paper>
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
  const muiTheme = useMuiTheme();
  const phone = !useMediaQuery(muiTheme.breakpoints.up('md'), { noSsr: true });
  const { pathname } = useLocation();
  const landing = useLanding();
  const auth = useAuth();
  useRouteTitle();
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
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Button href="#main" className="skip" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}
        sx={{ position: 'absolute', left: -9999, top: 8, zIndex: 'tooltip', bgcolor: 'background.paper', '&:focus': { left: 8 } }}>Skip to content</Button>
      {!phone && !landing && (
        <Drawer variant="permanent" aria-label="Sidebar" sx={{ width: DRAWER, flexShrink: 0, '& .MuiDrawer-paper': { width: DRAWER, boxSizing: 'border-box' } }}>
          <DrawerBody />
        </Drawer>
      )}
      {phone && <Drawer variant="temporary" open={menuOpen} onClose={() => setMenuOpen(false)} ModalProps={{ keepMounted: false }} sx={{ '& .MuiDrawer-paper': { width: DRAWER, maxWidth: '85vw' } }}>
        <DrawerBody onNavigate={() => setMenuOpen(false)} />
      </Drawer>}
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
        <AppBar position="sticky" sx={{ bgcolor: 'background.default' }}>
          <Toolbar sx={{ gap: 1 }}>
            {landing && <Logo />}
            {phone && !landing && <>
              {parent
                ? <IconButton edge="start" aria-label="Go to the previous page" onClick={goBack}><ArrowBackIcon /></IconButton>
                : <IconButton edge="start" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}><MenuIcon /></IconButton>}
              <Logo hideWordmark />
            </>}
            {!phone && !landing && <Typography color="text.secondary" noWrap>{pathname === '/' ? longDate() : sectionTitle(pathname)}</Typography>}
            <Box sx={{ flex: 1 }} />
            {landing ? null : !phone
              ? <Button variant="outlined" color="inherit" onClick={openPalette} aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'} startIcon={<SearchIcon />} sx={{ minWidth: 300, justifyContent: 'flex-start', color: 'text.secondary', borderColor: 'divider' }}>
                  <Box component="span" sx={{ flex: 1, textAlign: 'start' }}>Search cards, stores, pages</Box>
                  <Typography component="kbd" variant="caption" aria-hidden="true">{isMac ? '⌘' : 'Ctrl'} K</Typography>
                </Button>
              : <IconButton aria-label="Search" onClick={openPalette}><SearchIcon /></IconButton>}
            <ThemeButton />
            {landing ? authEnabled && !auth.user && <Button component={RouterLink} to="/account" variant="outlined">Sign in</Button> : authEnabled && <IconButton component={RouterLink} to="/account" aria-label="My account" title="My account"><PersonIcon /></IconButton>}
          </Toolbar>
        </AppBar>
        {banner}
        <Container component="main" id="main" tabIndex={-1} maxWidth="lg" sx={{ flex: 1, minWidth: 0, width: '100%', pt: { xs: 2, md: 4 }, pb: { xs: 3, md: 5 }, outline: 'none' }}>{children}</Container>
        {footer}
        {phone && !landing && <Box sx={{ height: 72 }} aria-hidden="true" />}
      </Box>
      {phone && !landing && <TabBar />}
      {paletteLoaded && <Suspense fallback={null}><PaletteHost open={paletteOpen} onClose={() => setPaletteOpen(false)} /></Suspense>}
    </Box>
  );
}
