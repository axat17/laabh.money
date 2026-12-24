import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Card, CardContent, List, ListButton, ListIcon, ListItem, ListText, Segment, SegmentButton, Text, TextField, useWide } from '../ui';
import { SearchIcon } from '../ui/icons';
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
      <Text variant="h2" component="h2" id={id} style={{ marginBottom: 8 }}>{label}</Text>
      <Card component="nav" aria-label={label}>
        <List>
          {items.map((i, n) => (
            <ListItem key={i.to} flush><ListButton to={i.to} divider={n < items.length - 1}>
              <ListIcon><i.icon color="primary" /></ListIcon>
              <ListText primary={i.label} secondary={details ? i.desc : undefined} />
            </ListButton></ListItem>
          ))}
        </List>
      </Card>
    </section>
  );
}

export default function MorePage() {
  const [text, setText] = useState('');
  const wide = useWide();
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length ? ALL.filter(i => { const t = `${i.label} ${i.short ?? ''} ${i.desc ?? ''}`.toLowerCase(); return words.every(w => t.includes(w)); }) : null;
  const [choice, setChoice] = useThemeChoice();
  return (
    <Page narrow>
      <PageHeader title="More" what="Extra tools. You don’t need these to get started." />
      <TextField id="more-search" label="Find a tool" placeholder="Like budget or flights" value={text} onChange={e => setText(e.target.value)} autoComplete="off" start={<SearchIcon />} />
      {found ? (found.length
        ? <NavList id="more-found" label={found.length === 1 ? '1 tool' : `${found.length} tools`} items={found} details />
        : <EmptyState title="No tool like that" role="status">Try a simpler word, like “points” or “loan”.</EmptyState>)
      : <>
        {GROUPS.map(([id, label, paths]) => <NavList key={id} id={id} label={label} items={paths.map(p => ALL.find(i => i.to === p)!)} details={wide} />)}
        <NavList id="more-help" label="Backup & help" items={HELP} details={wide} />
      <section aria-labelledby="more-look">
        <Text variant="h2" component="h2" id="more-look" style={{ marginBottom: 8 }}>Colors</Text>
        <Card><CardContent>
          <Segment aria-label="Colors" value={choice} onChange={(_, v: ThemeChoice | null) => v && setChoice(v)}>
            <SegmentButton value="light">Light</SegmentButton>
            <SegmentButton value="dark">Dark</SegmentButton>
            <SegmentButton value="system">Like my device</SegmentButton>
          </Segment>
        </CardContent></Card>
      </section>
      </>}
      <Text variant="body2" color="secondary" component="div">
        <RouterLink to="/faq">Questions people ask</RouterLink>, <RouterLink to="/privacy">Privacy</RouterLink>, <RouterLink to="/terms">Terms</RouterLink>, <RouterLink to="/disclaimer">Small print</RouterLink>
        <TellUs kind="other" context="more">Tell us something</TellUs>
      </Text>
    </Page>
  );
}
