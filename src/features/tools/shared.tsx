import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import type { SvgIconComponent } from '@mui/icons-material';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonGroup from '@mui/material/ButtonGroup';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import CalendarAddIcon from '@mui/icons-material/EventAvailable';
import FamilyIcon from '@mui/icons-material/Groups';
import GlobeIcon from '@mui/icons-material/Public';
import HomeIcon from '@mui/icons-material/HomeOutlined';
import HotelIcon from '@mui/icons-material/Hotel';
import PlaneIcon from '@mui/icons-material/Flight';
import RemoveIcon from '@mui/icons-material/Remove';
import SchoolIcon from '@mui/icons-material/School';
import SearchIcon from '@mui/icons-material/Search';
import BagIcon from '@mui/icons-material/ShoppingBag';
import CartIcon from '@mui/icons-material/ShoppingCart';
import DiningIcon from '@mui/icons-material/Restaurant';
import ClearIcon from '@mui/icons-material/Clear';
import { CardLogo } from '../../components/CardLogo';
import { POPULAR_IDS } from '../../components/CardChooser';
import { useOwnedCards, useValuationCtx } from '../../components/walletUi';
import { useData } from '../../lib/data';
import { cppFor } from '../../lib/earn';
import { downloadText } from '../../lib/format';
import { buildIcs, type IcsEvent } from '../../lib/ics';
import { shortName } from '../../lib/plain';
import type { Card as CardT } from '../../lib/schema';
import { searchCards } from '../../lib/search';
import { stepValue, parseAmount } from '../../lib/tools/words';
import { useWallet } from '../../lib/useWallet';

/** Everything a tools page usually needs. Ranking is always by dollar value. */
export function useToolCtx() {
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const ctx = useValuationCtx();
  const owned = useOwnedCards();
  const cpp = (c: CardT) => cppFor(c, ctx);
  return { cards, wallet, actions, ctx, owned, cpp, pct: wallet.settings.creditUsagePct };
}

/** Icons for the planner's "Pick a starting point" and the trip picker (data keeps emoji; the UI uses line icons). */
export const PRESET_ICON: Record<string, SvgIconComponent> = { family: FamilyIcon, student: SchoolIcon, traveler: PlaneIcon, remote: HomeIcon };
export const TRIP_ICON: Record<string, SvgIconComponent> = { flights: PlaneIcon, hotels: HotelIcon, foreign: GlobeIcon, dining: DiningIcon, big: BagIcon, groceries: CartIcon };

/** The big answer at the top of a tools page. */
export function ToolResult({ children, label, ...rest }: { children: ReactNode; label?: string; 'aria-labelledby'?: string; 'aria-live'?: 'polite' }) {
  return <Card role="region" aria-label={label} {...rest}><CardContent>{children}</CardContent></Card>;
}

/** A pressable option tile (aria-pressed): used for "pick a starting point" style choices. */
export function OptionButton({ pressed, icon: Icon, children, onClick }: { pressed: boolean; icon?: SvgIconComponent; children: ReactNode; onClick: () => void }) {
  return (
    <Button fullWidth aria-pressed={pressed} variant={pressed ? 'contained' : 'outlined'} color={pressed ? 'primary' : 'inherit'} startIcon={Icon && <Icon />} onClick={onClick}
      sx={{ minHeight: 48, justifyContent: 'flex-start', textAlign: 'left', borderColor: pressed ? undefined : 'divider', bgcolor: pressed ? undefined : 'background.paper' }}>{children}</Button>
  );
}

/** − [ $ 300 ] + : buttons step the number, typing works too. */
export function Stepper({ label, name: nameProp, value, onChange, step = 25, prefix = '$', suffix }: {
  label: ReactNode; name?: string; value: number; onChange: (v: number) => void; step?: number; prefix?: string; suffix?: string; icon?: ReactNode;
}) {
  const id = useId();
  const [text, setText] = useState(String(value || 0));
  useEffect(() => { setText(t => (parseAmount(t) === value ? t : String(value || 0))); }, [value]);
  const name = nameProp ?? (typeof label === 'string' ? label : 'this');
  return (
    <Stack spacing={0.5}>
      <Typography component="label" htmlFor={id} sx={{ fontWeight: 600 }}>{label}</Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <ButtonGroup variant="outlined" color="inherit" sx={{ alignItems: 'stretch' }}>
          <Button aria-label={`Less for ${name}`} onClick={() => onChange(stepValue(value, -step))}><RemoveIcon /></Button>
          <TextField id={id} value={text} onChange={e => { setText(e.target.value); onChange(parseAmount(e.target.value)); }} onFocus={e => e.target.select()} onBlur={() => setText(String(value || 0))}
            slotProps={{ htmlInput: { inputMode: 'numeric', 'aria-describedby': suffix ? `${id}-s` : undefined, style: { textAlign: 'center' } }, input: { startAdornment: prefix ? <InputAdornment position="start">{prefix}</InputAdornment> : undefined } }}
            sx={{ width: 140, '& fieldset': { borderRadius: 0 } }} />
          <Button aria-label={`More for ${name}`} onClick={() => onChange(stepValue(value, step))}><AddIcon /></Button>
        </ButtonGroup>
        {suffix && <Typography color="text.secondary" id={`${id}-s`}>{suffix}</Typography>}
      </Stack>
    </Stack>
  );
}

/** "Add reminders to my calendar" (downloads a calendar file). */
export function CalendarButton({ events, name, file }: { events: IcsEvent[]; name: string; file: string }) {
  const { wallet } = useWallet();
  if (!events.length) return null;
  return (
    <Card><CardContent>
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <Box><Typography sx={{ fontWeight: 600 }}>Get a reminder</Typography><Typography color="text.secondary">Your phone or computer will remind you before it’s too late.</Typography></Box>
        <Button variant="outlined" startIcon={<CalendarAddIcon />} onClick={() => downloadText(file, buildIcs(events, { leadDays: wallet.settings.leadDays, now: new Date(), calName: name }), 'text/calendar')}>Add reminders to my calendar</Button>
      </Stack>
    </CardContent></Card>
  );
}

/** Pick a card by its name: search box + your cards + popular cards. */
export function CardPicker({ label, onPick, exclude = [] }: { label: string; onPick: (c: CardT) => void; exclude?: string[] }) {
  const { cards } = useData();
  const owned = useOwnedCards();
  const [q, setQ] = useState('');
  const id = useId();
  const list = useMemo(() => {
    const base = q.trim() ? searchCards(cards, q) : [...owned, ...POPULAR_IDS.map(i => cards.find(c => c.id === i)).filter((c): c is CardT => !!c)];
    return [...new Map(base.filter(c => !exclude.includes(c.id)).map(c => [c.id, c])).values()].slice(0, q.trim() ? 6 : 8);
  }, [cards, owned, q, exclude]);
  return (
    <Stack spacing={1}>
      <TextField id={id} label={label} placeholder="Like Amex Gold" value={q} onChange={e => setQ(e.target.value)} autoComplete="off"
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment>, endAdornment: q ? <IconButton size="small" aria-label="Clear" onClick={() => setQ('')}><ClearIcon fontSize="small" /></IconButton> : undefined } }} />
      <Grid container spacing={1} component="ul" aria-label={q.trim() ? 'Matching cards' : 'Cards to pick from'} sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {list.map(c => (
          <Grid component="li" key={c.id} size={{ xs: 12, sm: 6 }}>
            <Card><CardActionArea onClick={() => { onPick(c); setQ(''); }} sx={{ p: 1, display: 'flex', justifyContent: 'flex-start', gap: 1.5 }}>
              <CardLogo card={c} /><Typography variant="body2" sx={{ fontWeight: 600 }}>{shortName(c)}</Typography>
            </CardActionArea></Card>
          </Grid>
        ))}
        {!list.length && <Grid size={12}><Typography color="text.secondary">No card with that name. Try a shorter word, like “Gold”.</Typography></Grid>}
      </Grid>
    </Stack>
  );
}

/** Tiny persisted UI state (not part of My cards) for inputs the saved data has no slot for. */
export function useLocal<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => { try { const t = localStorage.getItem(key); return t ? (JSON.parse(t) as T) : init; } catch { return init; } });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ } }, [key, v]);
  return [v, setV];
}

/** Round dollars for big sentences: "$1,234". */
export const dollars = (n: number) => `$${Math.round(Math.max(0, n)).toLocaleString('en-US')}`;
