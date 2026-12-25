// ⌘K command palette: a dialog with a search Input and a short result list over pages, your cards, kinds of shopping, 3,000+ stores and every card.
// Typing is debounced; each group keeps only its top matches, so it stays fast on any phone.
import { createElement, useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, ListIcon, ListText, SearchPick } from '../ui';
import { SchoolIcon, StoreIcon } from '../ui/icons';
import { CardLogo } from '../components/CardLogo';
import { categoryIcon } from '../components/icons';
import { useOwnedCards } from '../components/walletUi';
import { useData } from '../lib/data';
import { CATEGORY_TILES, shortName } from '../lib/plain';
import { placeName } from '../lib/place';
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
  const q = useDeferredValue(text);
  useEffect(() => { if (open) setText(''); }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const ownedIds = new Set(owned.map(c => c.id));
    return [
      ...[...TABS.filter(t => t.to !== '/more'), ...MORE_NAV, ...DEBT_NAV].map(t => ({ id: 'p' + t.to, group: 'Pages', label: t.label, to: t.to, icon: <t.icon />, keywords: t.desc })),
      ...learn.map(t => ({ id: 'l' + t.slug, group: 'Learn', label: t.title, hint: 'Learn', to: `/learn/${t.slug}`, icon: <SchoolIcon />, keywords: `${t.summary} ${t.gist}` })),
      ...owned.map(c => ({ id: 'o' + c.id, group: 'Your cards', label: shortName(c), hint: c.issuer, to: `/card/${c.id}`, icon: <CardLogo card={c} />, keywords: c.name })),
      ...CATEGORY_TILES.map(t => ({ id: 'c' + t.id, group: 'What are you buying?', label: t.label, to: `/which-card/${t.id}`, icon: createElement(categoryIcon(t.id)), keywords: t.words })),
      ...merchants.map(m => ({ id: 'm' + m.name, group: 'Stores', label: m.name, to: `/which-card/store/${encodeURIComponent(m.name)}`, icon: <StoreIcon />, keywords: m.aliases.join(' ') })),
      ...cards.filter(c => !ownedIds.has(c.id)).map(c => ({ id: 'a' + c.id, group: 'All cards', label: shortName(c), hint: c.issuer, to: `/card/${c.id}`, icon: <CardLogo card={c} />, keywords: c.name })),
    ];
  }, [cards, merchants, owned]);
  // A name we don't have ("Ani Ramen") still leads to an answer.
  const found = useMemo(() => {
    const top = rankPalette(items, q), n = norm(q);
    return n.length < 2 || top.some(x => norm(x.label) === n) ? top : [...top, { id: 'any', group: 'Stores', label: `Best card for “${placeName(q)}”`, hint: 'A store or restaurant not listed here', to: `/which-card?q=${encodeURIComponent(q.trim())}`, icon: <StoreIcon /> }];
  }, [items, q]);
  const go = (it: PaletteItem) => { onClose(); nav(it.to); };

  return (
    <Dialog open={open} onClose={onClose} aria-label="Search cards, stores and pages">
      <DialogTitle>Search</DialogTitle>
      <DialogContent>
        <SearchPick<PaletteItem> autoFocus always aria-label="Search cards, stores and pages" placeholder="Search cards, stores, pages" value={text} onChange={setText} listLabel="Results"
          found={found} keyOf={it => it.id} onPick={go} none="Nothing found. Try a card name, a store, or “free money”."
          row={it => <><ListIcon>{it.icon}</ListIcon><ListText primary={it.label} secondary={it.hint ?? it.group} /></>} />
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}
