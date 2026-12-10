import { useId, useState } from 'react';
import Alert from '@mui/material/Alert';
import Grid from '@mui/material/Grid';
import InputAdornment from '@mui/material/InputAdornment';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import SearchIcon from '@mui/icons-material/Search';
import { NoCardsYet } from '../../components/walletUi';
import { Details, Page, PageHeader, Section, ToggleChip } from '../../components/common';
import { useData } from '../../lib/data';
import { plainify, shortName } from '../../lib/plain';
import { norm } from '../../lib/search';
import { pointsName, ratioWords } from '../../lib/tools/words';
import { useLocal, useToolCtx } from './shared';

export default function TransfersPage() {
  const { currencies } = useData();
  const { owned, wallet } = useToolCtx();
  const [type, setType] = useState<'all' | 'airline' | 'hotel'>('all');
  const [all, setAll] = useLocal('perkpilot.transfers.all', false);
  const [q, setQ] = useState('');
  const id = useId();
  const mine = new Set([...owned.map(c => c.currencyId), ...Object.keys(wallet.balances)]);
  const myList = currencies.filter(c => c.partners.length && mine.has(c.id));
  const list = all || !myList.length ? currencies.filter(c => c.partners.length) : myList;
  const showingAll = list !== myList;
  const match = (name: string, t: string) => (type === 'all' || t === type) && (!q.trim() || norm(name).includes(norm(q)));
  const header = (what: string) => <PageHeader title="Turn points into flights & hotels" what={what} />;
  if (!owned.length && !mine.size) return <Page>{header('Some bank points can be moved to airlines and hotels.')}<NoCardsYet why="Add your cards first. Then we’ll show where your points can go." /></Page>;
  return (
    <Page>
      {header('Some bank points can be moved to airlines and hotels. Sometimes that makes them worth a lot more.')}
      <Stack spacing={2}>
        {!myList.length && <Alert severity="info" role="status">Your cards’ points can’t be moved to airlines or hotels. That’s fine — they’re simple to use as they are! Below is what other banks’ points can do.</Alert>}
        <Section>
          <Stack spacing={1.5}>
            <TextField id={id} type="search" label="Which airline or hotel do you like?" placeholder="Like Delta, United or Hyatt" value={q} onChange={e => setQ(e.target.value)} autoComplete="off"
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }} />
            <Stack direction="row" spacing={1} useFlexGap role="group" aria-label="Show" sx={{ flexWrap: 'wrap' }}>
              {([['all', 'Everything'], ['airline', 'Airlines'], ['hotel', 'Hotels']] as const).map(([t, l]) => <ToggleChip key={t} on={type === t} onClick={() => setType(t)}>{l}</ToggleChip>)}
              {myList.length > 0 && <ToggleChip on={all} onClick={() => setAll(!all)}>Show other banks too</ToggleChip>}
            </Stack>
          </Stack>
        </Section>
        <Alert severity="warning">Moving points can’t be undone. Only move them when you’re ready to book.</Alert>
        <Grid container spacing={2}>
          {list.map(c => {
            const ps = c.partners.filter(p => match(p.name, p.type));
            const cardsHere = owned.filter(o => o.currencyId === c.id);
            return (
              <Grid key={c.id} size={{ xs: 12, lg: 6 }}>
                <Section aria-labelledby={`t-${c.id}`} title={<span id={`t-${c.id}`}>{showingAll && !mine.has(c.id) ? '' : 'Your '}{pointsName(c)} can go to:</span>} description={cardsHere.length > 0 ? `From your ${cardsHere.map(shortName).join(', ')}` : undefined}>
                  {!ps.length ? <Typography color="text.secondary">None that match.</Typography> : (
                    <List aria-label={`${pointsName(c)} partners`} disablePadding>
                      {ps.map(p => <ListItem key={p.name} disableGutters divider><ListItemText primary={p.name} secondary={`${ratioWords(p.ratio, pointsName(c), p.type)}${p.note ? `. ${plainify(p.note)}` : ''}`} slotProps={{ primary: { sx: { fontWeight: 600 } } }} /></ListItem>)}
                    </List>
                  )}
                  {c.redemptionTips.length > 0 && <Details title={`Tips for ${pointsName(c)}`}>
                    <Typography color="text.secondary">The bank calls these “{c.name}”.</Typography>
                    <ul>{c.redemptionTips.map(t => <li key={t}>{t}</li>)}</ul></Details>}
                </Section>
              </Grid>
            );
          })}
        </Grid>
      </Stack>
    </Page>
  );
}
