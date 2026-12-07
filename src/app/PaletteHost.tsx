import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store } from 'lucide-react';
import { useOwnedCards } from '../components/ui';
import { useData } from '../lib/data';
import { CATEGORY_TILES, shortName } from '../lib/plain';
import { CardArt } from '../ui/CardArt';
import { CommandPalette, type PaletteItem } from '../ui/CommandPalette';
import { categoryIcon, IconTile } from '../ui/icons';
import { MORE_NAV, TABS } from './nav';

/** Builds the palette's list from the app's data: pages, your cards, categories, stores and every card. */
export default function PaletteHost({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { cards, merchants } = useData();
  const owned = useOwnedCards();
  const nav = useNavigate();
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
  return <CommandPalette open={open} onClose={onClose} items={items} onSelect={it => nav(it.to)} />;
}
