import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { Box, Button, Card, CardContent, IconButton, List, ListButton, ListIcon, ListItem, ListText, SearchPick, Stack, Text, TextField } from '../../ui';
import { AddIcon, BagIcon, CalendarAddIcon, CartIcon, DiningIcon, FamilyIcon, GlobeIcon, HomeIcon, HotelIcon, PlaneIcon, RemoveIcon, SchoolIcon, type Icon } from '../../ui/icons';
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
export const PRESET_ICON: Record<string, Icon> = { family: FamilyIcon, student: SchoolIcon, traveler: PlaneIcon, remote: HomeIcon };
export const TRIP_ICON: Record<string, Icon> = { flights: PlaneIcon, hotels: HotelIcon, foreign: GlobeIcon, dining: DiningIcon, big: BagIcon, groceries: CartIcon };

/** The big answer at the top of a tools page. */
export function ToolResult({ children, label, ...rest }: { children: ReactNode; label?: string; 'aria-labelledby'?: string; 'aria-live'?: 'polite' }) {
  return <Card role="region" aria-label={label} {...rest}><CardContent>{children}</CardContent></Card>;
}

/** A pressable option tile (aria-pressed): used for "pick a starting point" style choices. */
export function OptionButton({ pressed, icon: Icon, children, onClick }: { pressed: boolean; icon?: Icon; children: ReactNode; onClick: () => void }) {
  return (
    <Button fullWidth aria-pressed={pressed} variant={pressed ? 'contained' : 'outlined'} startIcon={Icon && <Icon />} onClick={onClick}
      style={{ justifyContent: 'flex-start', textAlign: 'left' }}>{children}</Button>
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
      <Text>{label}</Text>
      <Stack direction="row" spacing={1} style={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <IconButton aria-label={`Less for ${name}`} onClick={() => onChange(stepValue(value, -step))}><RemoveIcon /></IconButton>
          <TextField id={id} value={text} onChange={e => { setText(e.target.value); onChange(parseAmount(e.target.value)); }} onBlur={() => setText(String(value || 0))}
            inputMode={'numeric'} aria-describedby={suffix ? `${id}-s` : undefined} aria-label={name} start={prefix || undefined}
            style={{ width: 140 }} />
          <IconButton aria-label={`More for ${name}`} onClick={() => onChange(stepValue(value, step))}><AddIcon /></IconButton>
        {suffix && <Text color="secondary" id={`${id}-s`}>{suffix}</Text>}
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
      <Stack direction="row" spacing={1.5} style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <Box><Text style={{ fontWeight: 600 }}>Get a reminder</Text><Text color="secondary">Your phone or computer will remind you before it’s too late.</Text></Box>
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
  const pick = (c: CardT) => { onPick(c); setQ(''); };
  const row = (c: CardT) => <><ListIcon><CardLogo card={c} /></ListIcon><ListText primary={shortName(c)} /></>;
  return (
    <Stack spacing={1}>
      <SearchPick<CardT> id={id} label={label} placeholder="Like Amex Gold" value={q} onChange={setQ} found={q.trim() ? list : []} keyOf={c => c.id} onPick={pick} row={row} listLabel="Matching cards" none="No card with that name. Try a shorter word, like “Gold”." />
      {!q.trim() && <List inset aria-label="Cards to pick from">{list.map((c, i) => <ListItem key={c.id} flush divider={i < list.length - 1}><ListButton onClick={() => pick(c)}>{row(c)}</ListButton></ListItem>)}</List>}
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
