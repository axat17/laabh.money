// ⌘K command palette: antd Modal + a virtual list over pages, your cards, kinds of shopping, 3,000+ stores and every card.
// Typing is debounced; each group keeps only its top matches, so it stays fast on any phone.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Input, Modal, type InputRef } from 'antd';
import { CornerDownLeft, Search, Store } from 'lucide-react';
import { useOwnedCards } from '../components/ui';
import { useData } from '../lib/data';
import { CATEGORY_TILES, shortName } from '../lib/plain';
import { fuzzyScore, norm } from '../lib/search';
import { CardArt } from '../ui/CardArt';
import { categoryIcon, IconTile } from '../ui/icons';
import { VirtualList, type VirtualListHandle } from '../kit/VirtualList';
import { MORE_NAV, TABS } from './nav';

export interface PaletteItem { id: string; group: string; label: string; hint?: string; to: string; icon?: ReactNode; keywords?: string }
type Row = { kind: 'head'; id: string; label: string } | { kind: 'item'; id: string; item: PaletteItem; index: number };

/** Per-group caps: the best few of each kind (stores are many, so they get more room). */
export const GROUP_LIMITS: Record<string, number> = { Pages: 5, 'Your cards': 6, 'What are you buying?': 5, Stores: 25, 'All cards': 12 };
const ORDER = ['Pages', 'Your cards', 'What are you buying?', 'Stores', 'All cards'];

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

const ROW = 56;

export default function PaletteHost({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { cards, merchants } = useData();
  const owned = useOwnedCards();
  const nav = useNavigate();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<InputRef>(null);
  const list = useRef<VirtualListHandle>(null);
  useEffect(() => { const h = setTimeout(() => setQ(text), text ? 90 : 0); return () => clearTimeout(h); }, [text]);
  useEffect(() => { if (open) { setText(''); setQ(''); setActive(0); setTimeout(() => input.current?.focus(), 30); } }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const ownedIds = new Set(owned.map(c => c.id));
    return [
      ...[...TABS.filter(t => t.to !== '/more'), ...MORE_NAV].map(t => ({ id: 'p' + t.to, group: 'Pages', label: t.label, to: t.to, icon: <IconTile icon={t.icon} tint="slate" size={32} />, keywords: t.desc })),
      ...owned.map(c => ({ id: 'o' + c.id, group: 'Your cards', label: shortName(c), hint: c.issuer, to: `/card/${c.id}`, icon: <CardArt card={c} size="sm" />, keywords: c.name })),
      ...CATEGORY_TILES.map(t => { const ci = categoryIcon(t.id); return { id: 'c' + t.id, group: 'What are you buying?', label: t.label, to: `/which-card/${t.id}`, icon: <IconTile icon={ci.icon} tint={ci.tint} size={32} />, keywords: t.words }; }),
      ...merchants.map(m => ({ id: 'm' + m.name, group: 'Stores', label: m.name, to: `/which-card/store/${encodeURIComponent(m.name)}`, icon: <IconTile icon={Store} tint="slate" size={32} />, keywords: m.aliases.join(' ') })),
      ...cards.filter(c => !ownedIds.has(c.id)).map(c => ({ id: 'a' + c.id, group: 'All cards', label: shortName(c), hint: c.issuer, to: `/card/${c.id}`, icon: <CardArt card={c} size="sm" />, keywords: c.name })),
    ];
  }, [cards, merchants, owned]);
  const found = useMemo(() => rankPalette(items, q), [items, q]);
  const rows = useMemo<Row[]>(() => {
    const r: Row[] = [];
    let g = '';
    found.forEach((it, index) => { if (it.group !== g) { g = it.group; r.push({ kind: 'head', id: 'h' + g, label: g }); } r.push({ kind: 'item', id: it.id, item: it, index }); });
    return r;
  }, [found]);
  useEffect(() => { setActive(0); }, [found]);
  const rowOf = (i: number) => rows.findIndex(r => r.kind === 'item' && r.index === i);
  useEffect(() => { list.current?.scrollToIndex(Math.max(0, rowOf(active))); }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (it: PaletteItem | undefined) => { if (!it) return; onClose(); nav(it.to); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(found.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); go(q === text ? found[active] : rankPalette(items, text)[0]); }
  };

  return (
    <Modal open={open} onCancel={onClose} footer={null} closable={false} width={640} className="pp-palette" title={<span className="sr-only">Search</span>}
      destroyOnHidden={false} styles={{ body: { padding: 0 } }} aria-label="Search cards, stores and pages">
      <div className="pal-input">
        <Input ref={input} size="large" variant="borderless" value={text} onChange={e => setText(e.target.value)} onKeyDown={onKey}
          prefix={<Search size={20} strokeWidth={1.6} aria-hidden="true" />} placeholder="Search cards, stores, pages" autoComplete="off" spellCheck={false}
          role="combobox" aria-expanded={found.length > 0} aria-controls="pal-list" aria-autocomplete="list" aria-label="Search cards, stores and pages"
          aria-activedescendant={found.length ? `pal-o${active}` : undefined} />
      </div>
      {found.length ? (
        <VirtualList<Row> ref={list} id="pal-list" role="listbox" aria-label="Results" tabIndex={-1} className="pal-list" items={rows} rowHeight={ROW} maxHeight={ROW * 8}
          renderRow={(r, _i, style) => r.kind === 'head'
            ? <div key={r.id} className="pal-head" style={style} aria-hidden="true">{r.label}</div>
            : (
              <div key={r.id} id={`pal-o${r.index}`} role="option" aria-selected={r.index === active} aria-label={`${r.item.label}${r.item.hint ? `, ${r.item.hint}` : ''} (${r.item.group})`}
                className={`pal-opt${r.index === active ? ' is-active' : ''}`} style={style}
                onMouseDown={e => e.preventDefault()} onMouseMove={() => r.index !== active && setActive(r.index)} onClick={() => go(r.item)}>
                <span className="pal-lead">{r.item.icon}</span>
                <span className="grow"><span className="pal-label">{r.item.label}</span>{r.item.hint && <span className="pal-hint">{r.item.hint}</span>}</span>
                {r.index === active && <CornerDownLeft size={16} aria-hidden="true" className="pal-enter" />}
              </div>
            )} />
      ) : <p className="pal-empty" role="status">Nothing found. Try a card name, a store, or “free money”.</p>}
      <p className="pal-foot" aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd> to move · <kbd>Enter</kbd> to open · <kbd>Esc</kbd> to close</p>
    </Modal>
  );
}
