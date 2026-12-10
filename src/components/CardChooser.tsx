import { useCallback, useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import MuiCard from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import InputAdornment from '@mui/material/InputAdornment';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CheckIcon from '@mui/icons-material/Check';
import SearchIcon from '@mui/icons-material/Search';
import { ToggleChip, useToast } from './common';
import { CardArt, PictureNote } from './CardArt';
import { TellUs } from './Feedback';
import { useData } from '../lib/data';
import { shortName } from '../lib/plain';
import type { Card } from '../lib/schema';
import { searchCards } from '../lib/search';
import { useWallet } from '../lib/useWallet';

export const POPULAR_IDS = [
  'amex-gold', 'amex-platinum', 'chase-sapphire-preferred', 'chase-freedom-unlimited', 'chase-sapphire-reserve', 'chase-freedom-flex',
  'capital-one-venture-x', 'capital-one-savorone', 'citi-double-cash', 'discover-it-cash-back', 'wells-fargo-active-cash', 'apple-card',
];
export const BANKS = [['Amex', 'American Express'], ['Chase', 'Chase'], ['Capital One', 'Capital One'], ['Citi', 'Citi'], ['Discover', 'Discover'], ['Wells Fargo', 'Wells Fargo'], ['Bank of America', 'Bank of America'], ['Other', '']] as const;
const KNOWN = BANKS.map(b => b[1]).filter(Boolean) as string[];

/** Add/remove a card with a toast + Undo. */
export function useToggleCard() {
  const { wallet, actions } = useWallet();
  const toast = useToast();
  return useCallback((c: Card) => {
    if (wallet.cardIds.includes(c.id)) {
      const before = wallet;
      actions.removeCard(c.id);
      toast({ text: `Removed ${shortName(c)}`, action: { label: 'Undo', onClick: () => actions.replace(before) } });
    } else {
      actions.addCard(c.id);
      toast({ text: `Added ${shortName(c)}`, tone: 'success', action: { label: 'Undo', onClick: () => actions.removeCard(c.id) } });
    }
  }, [wallet, actions, toast]);
}

/** "Which cards do you have?": a search box with a pick-list over all cards. Enter adds the first match; picking toggles. */
export function CardSearch({ label = 'Which cards do you have?' }: { label?: string; hideLabel?: boolean }) {
  const { cards } = useData();
  const { wallet } = useWallet();
  const toggle = useToggleCard();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const found = useMemo(() => (text.trim() ? searchCards(cards, text).slice(0, 80) : []), [cards, text]);
  return (
    <Stack spacing={0.5}>
      <Autocomplete<Card> id="card-search" options={found} value={null} inputValue={text} autoHighlight blurOnSelect={false} filterOptions={x => x} open={open && text.trim().length > 0} onOpen={() => setOpen(true)} onClose={() => setOpen(false)}
        getOptionLabel={c => c.name} isOptionEqualToValue={(a, b) => a.id === b.id}
        onInputChange={(_, v, reason) => { if (reason !== 'reset') setText(v); }}
        onChange={(_, c) => { setText(''); if (c) toggle(c); }}
        noOptionsText="No card with that name. Try the bank name, like “Chase”."
        renderOption={(props, c) => {
          const { key, ...rest } = props as typeof props & { key: string };
          const on = wallet.cardIds.includes(c.id);
          return (
            <Box component="li" key={key} {...rest} sx={{ gap: 1.5 }}>
              <CardArt card={c} size="sm" />
              <Box sx={{ flex: 1, minWidth: 0 }}><Typography noWrap sx={{ fontWeight: 600 }}>{c.name}</Typography><Typography variant="body2" color="text.secondary" noWrap>{c.issuer}</Typography></Box>
              {on ? <Chip size="small" color="success" variant="outlined" icon={<CheckIcon />} label="Added" /> : <Chip size="small" variant="outlined" label="Add" />}
            </Box>
          );
        }}
        renderInput={params => (
          <TextField {...params} label={label} placeholder="Like Amex Gold" helperText="Pick from the list as you type. Press Enter to add the first one." slotProps={{
            ...params.slotProps, input: { ...params.slotProps.input, startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }, htmlInput: { ...params.slotProps.htmlInput, spellCheck: false, autoComplete: 'off' },
          }} />
        )} />
      <Box className="sr-only" role="status" aria-live="polite" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{text.trim() ? (found.length === 1 ? '1 card found' : `${found.length} cards found`) : ''}</Box>
    </Stack>
  );
}

/** Popular card pictures with bank filter chips. Tapping a picture adds it (or removes it again). */
export function PopularCards() {
  const { cards } = useData();
  const { wallet } = useWallet();
  const toggle = useToggleCard();
  const [bank, setBank] = useState<string | null>(null);
  const grid = useMemo(() => {
    if (bank === null) return POPULAR_IDS.map(i => cards.find(c => c.id === i)).filter((c): c is Card => !!c);
    return cards.filter(c => bank === '' ? !KNOWN.includes(c.issuer) : c.issuer === bank);
  }, [cards, bank]);
  return (
    <Stack component="section" aria-label="Popular cards" spacing={1.5}>
      <Box>
        <Typography variant="h2" component="h2">{bank === null ? 'Popular cards' : `${BANKS.find(b => b[1] === bank)?.[0]} cards`}</Typography>
        <Typography color="text.secondary">Tap the ones you have.</Typography>
      </Box>
      <Stack direction="row" role="group" aria-label="Show cards from a bank" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <ToggleChip on={bank === null} onClick={() => setBank(null)}>Popular</ToggleChip>
        {BANKS.map(([l, issuer]) => <ToggleChip key={l} on={bank === issuer} onClick={() => setBank(issuer)}>{l}</ToggleChip>)}
      </Stack>
      <Grid container spacing={1.5}>
        {grid.map(c => {
          const on = wallet.cardIds.includes(c.id);
          return (
            <Grid key={c.id} size={{ xs: 6, sm: 4, md: 3, xl: 2 }}>
              <MuiCard sx={{ height: '100%', borderColor: on ? 'primary.main' : undefined, borderWidth: on ? 2 : 1 }}>
                <CardActionArea aria-pressed={on} onClick={() => toggle(c)} sx={{ height: '100%', p: 1 }}>
                  <CardArt card={c} />
                  <Stack direction="row" sx={{ mt: 1, justifyContent: 'space-between', alignItems: 'center', gap: 0.5 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{shortName(c)}</Typography>
                    {on && <CheckIcon fontSize="small" color="success" aria-hidden="true" />}
                  </Stack>
                  {shortName(c) !== c.name && <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}> ({c.name})</Box>}
                </CardActionArea>
              </MuiCard>
            </Grid>
          );
        })}
      </Grid>
      <PictureNote>{' '}<Link component={RouterLink} to="/more">Pictures off?</Link></PictureNote>
    </Stack>
  );
}

/** Search + popular pictures + bank chips (used on the first visit and on "Add cards"). */
export function CardChooser() {
  return (
    <Stack spacing={2}>
      <CardSearch />
      <PopularCards />
      <Typography color="text.secondary"><TellUs kind="missing-card" context="add cards">Can’t find your card? Tell us</TellUs></Typography>
    </Stack>
  );
}
