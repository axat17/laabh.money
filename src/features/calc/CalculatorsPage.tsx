// Every calculator in one searchable list.
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import InputAdornment from '@mui/material/InputAdornment';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import SearchIcon from '@mui/icons-material/Search';
import { EmptyState, Page, PageHeader } from '../../components/common';
import { CALCS } from '../../lib/calc/defs';
import { CALC_GROUPS, type GroupId } from '../../lib/calc/types';

interface Item { to: string; group: GroupId; title: string; what: string; words?: string }
/** Bigger calculators that have their own page. */
const PAGES: Item[] = [
  { to: '/buy-a-home', group: 'home', title: 'What it really costs to buy a home', what: 'Every cost, in all 50 states and DC.', words: 'closing costs fha va usda property tax' },
  { to: '/loans?kind=home', group: 'home', title: 'Mortgage payment', what: 'Payment, interest and a full payment table.', words: 'home loan amortization' },
  { to: '/loans?kind=personal', group: 'loans', title: 'Personal loan', what: 'Payment and total interest.' },
  { to: '/loans?kind=student', group: 'loans', title: 'Student loan', what: 'Payment, even with a wait before you start.' },
  { to: '/loans?kind=card', group: 'loans', title: 'Pay off one card', what: 'How long it takes, and what it costs.', words: 'credit card' },
  { to: '/payoff', group: 'loans', title: 'Pay off all my debts', what: 'The best order to pay everything off.', words: 'snowball avalanche' },
  { to: '/loans?kind=car', group: 'car', title: 'Car loan', what: 'Payment with trade-in and sales tax.', words: 'auto' },
];
const ALL: Item[] = [...PAGES, ...CALCS.map(c => ({ to: `/calculators/${c.id}`, group: c.group, title: c.title, what: c.what, words: c.words }))];

function Rows({ items, label, id }: { items: Item[]; label: string; id: string }) {
  return (
    <section aria-labelledby={id}>
      <Typography variant="h2" component="h2" id={id} sx={{ mb: 1 }}>{label}</Typography>
      <Card><List disablePadding>{items.map((c, n) => (
        <ListItem key={c.to} disablePadding><ListItemButton component={RouterLink} to={c.to} divider={n < items.length - 1}><ListItemText primary={c.title} secondary={c.what} /></ListItemButton></ListItem>
      ))}</List></Card>
    </section>
  );
}

export default function CalculatorsPage() {
  const [text, setText] = useState('');
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = ALL.filter(c => { const t = `${c.title} ${c.what} ${c.words ?? ''}`.toLowerCase(); return words.every(w => t.includes(w)); });
  return (
    <Page>
      <PageHeader title="Calculators" what="Simple answers about homes, loans, cars, savings and pay. Nothing you type leaves this device." />
      <TextField id="calc-search" label="Find a calculator" placeholder="Like refinance or tip" value={text} onChange={e => setText(e.target.value)} autoComplete="off" sx={{ maxWidth: 480 }} slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }} />
      {words.length ? (found.length ? <Rows id="calc-found" label={found.length === 1 ? '1 calculator' : `${found.length} calculators`} items={found} />
        : <EmptyState title="No calculator like that" role="status">Try a simpler word, like “car” or “save”.</EmptyState>)
      : <>
        <Card><CardActionArea component={RouterLink} to="/buy-a-home"><CardContent>
          <Typography variant="h2" component="h2">Buying a home?</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>See every cost before it surprises you, in all 50 states and DC.</Typography>
        </CardContent></CardActionArea></Card>
        <Grid container spacing={3}>{CALC_GROUPS.map(([id, label]) => <Grid key={id} size={{ xs: 12, md: 6 }}><Rows id={`calc-${id}`} label={label} items={ALL.filter(c => c.group === id)} /></Grid>)}</Grid>
      </>}
    </Page>
  );
}
