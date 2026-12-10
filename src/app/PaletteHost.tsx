// ⌘K command palette: a dialog with a search Input and a short result list over pages, your cards, kinds of shopping, 3,000+ stores and every card.
// Typing is debounced; each group keeps only its top matches, so it stays fast on any phone.
import { createElement, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import InputAdornment from '@mui/material/InputAdornment';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import SchoolIcon from '@mui/icons-material/School';
import SearchIcon from '@mui/icons-material/Search';
import StoreIcon from '@mui/icons-material/Storefront';
import { CardArt } from '../components/CardArt';
import { categoryIcon } from '../components/icons';
import { useOwnedCards } from '../components/walletUi';
import { useData } from '../lib/data';
import { CATEGORY_TILES, shortName } from '../lib/plain';
import { fuzzyScore, norm } from '../lib/search';
import { MORE_NAV, TABS } from './nav';
import { DEBT_NAV } from './debtNav';
import learn from '../data/learn.json';

export interface PaletteItem { id: string; group: string; label: string; hint?: string; to: string; icon?: ReactNode; keywords?: string }

/** Per-group caps: the best few of each kind (stores are many, so they get more room). */
export const GROUP_LIMITS: Record<string, number> = { Pages: 5, Learn: 6, 'Your cards': 6, 'What are you buying?': 5, Stores: 25, 'All cards': 12 };
const ORDER = ['Pages', 'Learn', 'Your cards', 'What are you buying?', 'Stores', 'All cards'];

/** Ranks items for a query and keeps the top N of each group, in a fixed group order. Pure (tested). */
export function rankPalette(items: PaletteItem[], query: string, limits = GROUP_LIMITS): PaletteItem[] {
  const q = norm(query);
  const by = new Map<string, { it: PaletteItem; s: number }[]>();
  for (const it of items) {
    if (!q && (it.group === 'Stores' || it.group === 'All cards')) continue;
    const s = q ? Math.max(fuzzyScore(q, it.label) * 1.4, it.keywords ? fuzzyScore(q, it.keywords) : 0) : 1;
    if (s <= 0) continue;
    const arr = by.get(it.group) ?? [];
    arr.push({ it, s });
    by.set(it.group, arr);
  }
  const out: PaletteItem[] = [];
  for (const g of ORDER) {
    const arr = by.get(g);
    if (!arr) continue;
    if (q) arr.sort((a, b) => b.s - a.s || a.it.label.localeCompare(b.it.label));
    out.push(...arr.slice(0, limits[g] ?? 10).map(x => x.it));
  }
  return out;
}

export default function PaletteHost({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { cards, merchants } = useData();
  const owned = useOwnedCards();
  const nav = useNavigate();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { const h = setTimeout(() => setQ(text), text ? 90 : 0); return () => clearTimeout(h); }, [text]);
  useEffect(() => { if (open) { setText(''); setQ(''); setActive(0); setTimeout(() => input.current?.focus(), 30); } }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const ownedIds = new Set(owned.map(c => c.id));
    return [
      ...[...TABS.filter(t => t.to !== '/more'), ...MORE_NAV, ...DEBT_NAV].map(t => ({ id: 'p' + t.to, group: 'Pages', label: t.label, to: t.to, icon: <t.icon />, keywords: t.desc })),
      ...learn.map(t => ({ id: 'l' + t.slug, group: 'Learn', label: t.title, hint: 'Learn', to: `/learn/${t.slug}`, icon: <SchoolIcon />, keywords: `${t.summary} ${t.gist}` })),
      ...owned.map(c => ({ id: 'o' + c.id, group: 'Your cards', label: shortName(c), hint: c.issuer, to: `/card/${c.id}`, icon: <CardArt card={c} size="sm" />, keywords: c.name })),
      ...CATEGORY_TILES.map(t => ({ id: 'c' + t.id, group: 'What are you buying?', label: t.label, to: `/which-card/${t.id}`, icon: createElement(categoryIcon(t.id)), keywords: t.words })),
      ...merchants.map(m => ({ id: 'm' + m.name, group: 'Stores', label: m.name, to: `/which-card/store/${encodeURIComponent(m.name)}`, icon: <StoreIcon />, keywords: m.aliases.join(' ') })),
      ...cards.filter(c => !ownedIds.has(c.id)).map(c => ({ id: 'a' + c.id, group: 'All cards', label: shortName(c), hint: c.issuer, to: `/card/${c.id}`, icon: <CardArt card={c} size="sm" />, keywords: c.name })),
    ];
  }, [cards, merchants, owned]);
  const found = useMemo(() => rankPalette(items, q), [items, q]);
  useEffect(() => { setActive(0); }, [found]);
  useEffect(() => { document.getElementById(`pal-o${active}`)?.scrollIntoView?.({ block: 'nearest' }); }, [active]);

  const go = (it: PaletteItem | undefined) => { if (!it) return; onClose(); nav(it.to); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(found.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); go(q === text ? found[active] : rankPalette(items, text)[0]); }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-label="Search cards, stores and pages">
      <DialogTitle className="sr-only" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', p: 0 }}>Search</DialogTitle>
      <DialogContent sx={{ pt: '16px !important' }}>
        <TextField inputRef={input} value={text} onChange={e => setText(e.target.value)} onKeyDown={onKey} placeholder="Search cards, stores, pages" autoComplete="off"
          slotProps={{
            input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> },
            htmlInput: { spellCheck: false, role: 'combobox', 'aria-expanded': found.length > 0, 'aria-controls': 'pal-list', 'aria-autocomplete': 'list', 'aria-label': 'Search cards, stores and pages', 'aria-activedescendant': found.length ? `pal-o${active}` : undefined },
          }} />
        {found.length ? (
          <List id="pal-list" role="listbox" aria-label="Results" sx={{ mt: 1, maxHeight: 360, overflowY: 'auto' }}>
            {found.map((it, i) => (
              <ListItemButton key={it.id} id={`pal-o${i}`} role="option" aria-selected={i === active} selected={i === active} aria-label={`${it.label}${it.hint ? `, ${it.hint}` : ''} (${it.group})`}
                onMouseDown={e => e.preventDefault()} onMouseMove={() => i !== active && setActive(i)} onClick={() => go(it)}>
                <ListItemIcon sx={{ minWidth: 56 }}>{it.icon}</ListItemIcon>
                <ListItemText primary={it.label} secondary={it.hint} slotProps={{ primary: { noWrap: true }, secondary: { noWrap: true } }} />
                <Typography variant="caption" color="text.secondary">{it.group}</Typography>
              </ListItemButton>
            ))}
          </List>
        ) : <Typography color="text.secondary" role="status" sx={{ mt: 2 }}>Nothing found. Try a card name, a store, or “free money”.</Typography>}
        <Typography variant="caption" color="text.secondary" aria-hidden="true" sx={{ display: 'block', mt: 2 }}>Arrow keys to move, Enter to open, Esc to close</Typography>
      </DialogContent>
    </Dialog>
  );
}
