import { useId, useState } from 'react';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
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
import { pathsTo, reachableAirlines, type AirlinePath } from '../../lib/tools/paths';
import airlineData from '../../data/airlines.json';
import { AirlinesFile, type AirlineEntry, type Currency } from '../../lib/schema';
import { useLocal, useToolCtx } from './shared';

const AIRLINES: AirlineEntry[] = AirlinesFile.parse(airlineData);
const AIRLINE_NAMES = AIRLINES.map(a => a.airline).sort();

function PathCard({ from, p }: { from: string; p: AirlinePath }) {
  const why = p.steps === 1
    ? 'One move. Your points go straight to this airline, so this is the simplest way.'
    : `Two steps. ${p.viaAirline} and ${p.airline} are in the same airline group (${p.alliance}), and ${p.viaAirline}’s program can often book ${p.airline} flights. Handy when you want to compare which program shows seats.`;
  return (
    <Card variant="outlined"><CardContent>
      <Typography sx={{ fontWeight: 600 }}>{p.steps === 1 ? '1 step' : '2 steps'}: {from} → move to {p.via} → book a flight on {p.airline}</Typography>
      <Typography color="text.secondary">{why}</Typography>
    </CardContent></Card>
  );
}

function BookDifferentAirline({ list, mine, label }: { list: Currency[]; mine: Set<string>; label: (c: Currency) => string }) {
  const [pick, setPick] = useState<string>('');
  const [airline, setAirline] = useState<string | null>(null);
  const cur = list.find(c => c.id === pick) ?? list[0];
  const from = (c: Currency) => `${mine.has(c.id) ? 'Your ' : ''}${label(c)}`;
  const reverse = airline ? list.map(c => ({ c, paths: pathsTo(c, airline, AIRLINES) })).filter(r => r.paths.length) : [];
  const reach = !airline && cur ? reachableAirlines(cur, AIRLINES) : [];
  return (
    <Section title="Book a different airline" description="Your points can sometimes get you onto an airline you can’t move them to directly. Move them to one airline, then book a flight on another.">
      <Stack spacing={2}>
        <Stack direction="row" spacing={1} useFlexGap role="group" aria-label="Your points" sx={{ flexWrap: 'wrap' }}>
          {list.map(c => <ToggleChip key={c.id} on={cur?.id === c.id} onClick={() => setPick(c.id)}>{label(c)}</ToggleChip>)}
        </Stack>
        <Autocomplete options={AIRLINE_NAMES} value={airline} onChange={(_, v) => setAirline(v)} autoHighlight noOptionsText="We don’t know that airline yet."
          renderInput={params => <TextField {...params} label="Which airline do you want to fly? (optional)" placeholder="Like United or Qantas" />} />
        {airline ? (
          <Stack spacing={1.5} aria-live="polite">
            <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 700 }}>Which of my points can get me onto {airline}?</Typography>
            {!reverse.length && <Typography color="text.secondary">None of these points can get you onto {airline} this way. Try another airline.</Typography>}
            {[...reverse].sort((a, b) => a.paths[0].steps - b.paths[0].steps).map(r => r.paths.map(p => <PathCard key={`${r.c.id}-${p.via}`} from={from(r.c)} p={p} />))}
          </Stack>
        ) : (
          <Stack spacing={1.5} aria-live="polite">
            <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 700 }}>Airlines {cur ? `${from(cur)} can get you onto` : 'you can reach'}</Typography>
            {reach.map(r => <PathCard key={r.airline} from={cur ? from(cur) : ''} p={r.paths[0]} />)}
            {reach.some(r => r.paths[0].steps === 2) && <Typography variant="body2" color="text.secondary">Where an airline has more than one way in, pick it above to see them all.</Typography>}
          </Stack>
        )}
        <Typography variant="body2" color="text.secondary">Why bother: one kind of points can reach more airlines, you can compare which program shows seats, and you aren’t stuck with one airline. If one step already works, use it.</Typography>
        <Alert severity="warning">Check the airline’s site for seats and price before you move points. Moving points can’t be undone. Which partner airlines you can book differs by program. This list covers only the airline programs we track.</Alert>
      </Stack>
    </Section>
  );
}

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
        <BookDifferentAirline list={list} mine={mine} label={pointsName} />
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
