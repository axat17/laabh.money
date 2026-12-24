import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import FormControlLabel from '@mui/material/FormControlLabel';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import SearchIcon from '@mui/icons-material/Search';
import Typography from '@mui/material/Typography';
import { MORE_NAV, type NavItem } from '../app/nav';
import { DEBT_NAV } from '../app/debtNav';
import { EmptyState, Page, PageHeader } from '../components/common';
import { TellUs } from '../components/Feedback';
import { useWallet } from '../lib/useWallet';
import { useThemeChoice, type ThemeChoice } from '../theme/mode';

/** Kept for older imports: [emoji, title, description, path]. Use MORE_NAV from src/app/nav.ts instead. */
export const MORE_ITEMS = MORE_NAV.map(i => ['', i.label, i.desc ?? '', i.to] as const);
const ALL = [...MORE_NAV, ...DEBT_NAV];
/** What people come here to do, in their words. Anything new that isn't listed lands in the last group. */
const GROUPS: [id: string, label: string, paths: string[]][] = [
  ['more-cards', 'Get more from my cards', ['/progress', '/more-to-get', '/worth-it', '/subscriptions', '/calendar', '/report']],
  ['more-new', 'Choose a card', ['/add-next', '/compare', '/planner', '/bonuses', '/rotating', '/applications']],
  ['more-shop', 'Shopping & travel', ['/near-me', '/alerts', '/trip', '/points', '/transfers']],
  ['more-calc', 'Calculators', ['/buy-a-home', '/calculators']],
  ['more-money', 'My money', ['/budget', '/due', '/goals', '/net-worth']],
  ['more-debt', 'Debt & loans', DEBT_NAV.map(i => i.to)],
];
const LISTED = new Set(GROUPS.flatMap(g => g[2]));
const HELP = ALL.filter(i => !LISTED.has(i.to));

function NavList({ items, label, id, details }: { items: NavItem[]; label: string; id: string; details: boolean }) {
  return (
    <section aria-labelledby={id}>
      <Typography variant="h2" component="h2" id={id} sx={{ mb: 1 }}>{label}</Typography>
      <Card component="nav" aria-label={label}>
        <List disablePadding>
          {items.map((i, n) => (
            <ListItem key={i.to} disablePadding><ListItemButton component={RouterLink} to={i.to} divider={n < items.length - 1} sx={{ minHeight: 48 }}>
              <ListItemIcon><i.icon /></ListItemIcon>
              <ListItemText primary={i.label} secondary={details ? i.desc : undefined} />
            </ListItemButton></ListItem>
          ))}
        </List>
      </Card>
    </section>
  );
}

export default function MorePage() {
  const [text, setText] = useState('');
  const wide = useMediaQuery(useTheme().breakpoints.up('md'));
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length ? ALL.filter(i => { const t = `${i.label} ${i.short ?? ''} ${i.desc ?? ''}`.toLowerCase(); return words.every(w => t.includes(w)); }) : null;
  const [choice, setChoice] = useThemeChoice();
  const { wallet, actions } = useWallet();
  return (
    <Page narrow>
      <PageHeader title="More" what="Extra tools. You don’t need these to get started." />
      <TextField id="more-search" label="Find a tool" placeholder="Like budget or flights" value={text} onChange={e => setText(e.target.value)} autoComplete="off" slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }} />
      {found ? (found.length
        ? <NavList id="more-found" label={found.length === 1 ? '1 tool' : `${found.length} tools`} items={found} details />
        : <EmptyState title="No tool like that" role="status">Try a simpler word, like “points” or “loan”.</EmptyState>)
      : <>
        {GROUPS.map(([id, label, paths]) => <NavList key={id} id={id} label={label} items={paths.map(p => ALL.find(i => i.to === p)!)} details={wide} />)}
        <NavList id="more-help" label="Backup & help" items={HELP} details={wide} />
      <section aria-labelledby="more-look">
        <Typography variant="h2" component="h2" id="more-look" sx={{ mb: 1 }}>Colors</Typography>
        <Card><CardContent>
          <ToggleButtonGroup exclusive fullWidth aria-label="Colors" value={choice} onChange={(_, v: ThemeChoice | null) => v && setChoice(v)}>
            <ToggleButton value="light">Light</ToggleButton>
            <ToggleButton value="dark">Dark</ToggleButton>
            <ToggleButton value="system">Like my device</ToggleButton>
          </ToggleButtonGroup>
        </CardContent></Card>
      </section>
      <section aria-labelledby="pictures">
        <Typography variant="h2" component="h2" id="pictures" sx={{ mb: 1 }}>Card pictures</Typography>
        <Card><CardContent>
          <FormControlLabel sx={{ m: 0, alignItems: 'flex-start', justifyContent: 'space-between', width: '100%' }} labelPlacement="start"
            control={<Switch checked={wallet.settings.showPictures} onChange={(_, v) => actions.setSettings({ showPictures: v })} />}
            label={<Stack><Typography sx={{ fontWeight: 600 }}>Show real card pictures</Typography><Typography variant="body2" color="text.secondary">Each picture loads from the card’s bank website, so the bank can see your device’s address. Nothing about your cards is sent. Off: no pictures are requested.</Typography></Stack>} />
          <Typography variant="caption" color="text.secondary">Card pictures belong to their issuers.</Typography>
        </CardContent></Card>
      </section>
      </>}
      <Typography variant="body2" color="text.secondary" component="div">
        <Link component={RouterLink} to="/faq">Questions people ask</Link>, <Link component={RouterLink} to="/privacy">Privacy</Link>, <Link component={RouterLink} to="/terms">Terms</Link>, <Link component={RouterLink} to="/disclaimer">Small print</Link>
        <TellUs kind="other" context="more">Tell us something</TellUs>
      </Typography>
    </Page>
  );
}
