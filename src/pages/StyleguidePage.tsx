// Hidden route /#/styleguide: every src/ui component and state, for design review. Lazy-loaded; not in any nav.
import { useState, type ReactNode } from 'react';
import { ArrowRight, Bell, Check, Info, Lock, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { useTheme } from '../app/theme';
import { useData } from '../lib/data';
import { CARD_STYLES } from '../lib/cardStyles';
import { shortName } from '../lib/plain';
import type { Card } from '../lib/schema';
import { searchCards } from '../lib/search';
import { PageHeader } from '../ui/PageHeader';
import { Callout } from '../ui/Callout';
import { BarCompare } from '../ui/BarCompare';
import { Button, IconButton } from '../ui/Button';
import { CardArt } from '../ui/CardArt';
import { Badge, Chip, FilterChip } from '../ui/Chip';
import { Combobox } from '../ui/Combobox';
import { CommandPalette, type PaletteItem } from '../ui/CommandPalette';
import { Accordion, Disclosure } from '../ui/Disclosure';
import { EmptyState, type Illustration } from '../ui/EmptyState';
import { CATEGORY_ICON, IconTile } from '../ui/icons';
import { Menu } from '../ui/Menu';
import { ProgressBar, ProgressRing } from '../ui/Progress';
import { Sheet } from '../ui/Sheet';
import { Skeleton, SkeletonText } from '../ui/Skeleton';
import { Stat, Surface } from '../ui/Surface';
import { SegmentedControl, Tabs } from '../ui/Tabs';
import { Timeline } from '../ui/Timeline';
import { useToast } from '../ui/Toast';
import { Tooltip } from '../ui/Tooltip';

function Sec({ title, children }: { title: string; children: ReactNode }) {
  return <section className="sg-sec" aria-label={title}><h2 className="sg-h">{title}</h2><div className="sg-body">{children}</div></section>;
}
const TOKENS = ['--bg', '--surface', '--surface-2', '--border', '--text', '--text-2', '--brand', '--brand-soft', '--accent', '--success', '--warning', '--danger', '--info'];

export default function StyleguidePage() {
  const { cards } = useData();
  const toast = useToast();
  const [theme, toggleTheme] = useTheme();
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [palette, setPalette] = useState(false);
  const [seg, setSeg] = useState<'month' | 'year'>('month');
  const [tab, setTab] = useState('a');
  const [chip, setChip] = useState('all');
  const [picked, setPicked] = useState<string[]>(['amex-gold']);
  const tuned = Object.keys(CARD_STYLES).map(id => cards.find(c => c.id === id)).filter((c): c is Card => !!c);
  const others = cards.filter(c => !CARD_STYLES[c.id]).slice(0, 6);
  const items: PaletteItem[] = [{ id: '1', group: 'Pages', label: 'Free money', to: '/free-money' }, ...cards.slice(0, 8).map(c => ({ id: c.id, group: 'All cards', label: shortName(c), to: `/card/${c.id}`, icon: <CardArt card={c} size="sm" /> }))];
  return (
    <div className="styleguide stack-lg">
      <PageHeader eyebrow="PerkPilot design system v3" title="Styleguide" what="Every building block in one place, in every state. Not linked from the app."
        action={<Button variant="secondary" onClick={toggleTheme}>Switch to {theme === 'dark' ? 'light' : 'dark'} colors</Button>} />

      <Sec title="Color tokens">
        <div className="sg-swatches">{TOKENS.map(t => <div key={t} className="sg-swatch"><span style={{ background: `var(${t})` }} /><code>{t}</code></div>)}</div>
      </Sec>

      <Sec title="Type scale">
        <div className="stack-sm">{[48, 36, 30, 24, 20, 18, 16, 14, 12].map(n => <div key={n} style={{ fontSize: `var(--fs-${n})`, fontWeight: n >= 24 ? 700 : 400, letterSpacing: n >= 24 ? 'var(--track-display)' : undefined, lineHeight: 1.2 }}>{n}px — Use your Amex Gold <span className="num">$1,234.50</span></div>)}</div>
      </Sec>

      <Sec title="Buttons">
        <div className="row"><Button variant="secondary">Secondary</Button><Button variant="ghost">Ghost</Button><Button variant="danger" icon={<Trash2 />}>Remove</Button><Button variant="secondary" loading>Saving</Button><Button variant="secondary" disabled>Disabled</Button></div>
        <div className="row"><Button variant="secondary" size="sm" icon={<Plus />}>Small</Button><Button variant="secondary" size="lg" iconRight={<ArrowRight />}>Large</Button>
          <IconButton label="Notifications" icon={<Bell size={20} />} /><IconButton label="Add" variant="outline" icon={<Plus size={20} />} /></div>
        <p className="small muted">Primary (filled) buttons: one per screen. Shown alone below.</p>
        <div><Button iconRight={<ArrowRight />}>See my free money</Button></div>
      </Sec>

      <Sec title="Callouts & list rows">
        <div className="sg-grid">
          <Callout tone="info" title="Good to know"><ul><li>Only at US grocery stores.</li><li>Up to $25,000 a year.</li></ul></Callout>
          <Callout tone="warning">Moving points can’t be undone.</Callout>
          <Callout tone="success">You did it! The bonus should show up in a few weeks.</Callout>
        </div>
        <ul className="ui-list">
          <li className="ui-row"><span className="ui-row-main"><span className="ui-row-title">Row title</span><span className="ui-row-sub">A plain helper line</span></span><span className="ui-row-trail"><span className="amt-pill">$6</span></span></li>
          <li className="ui-row"><span className="ui-row-main"><span className="ui-row-title">Muted amount</span></span><span className="ui-row-trail"><span className="amt-pill is-muted">$1</span></span></li>
        </ul>
      </Sec>
      <Sec title="Chips & badges">
        <div className="chips">{['all', 'amex', 'chase'].map(c => <FilterChip key={c} selected={chip === c} onClick={() => setChip(c)}>{c === 'all' ? 'All cards' : c[0].toUpperCase() + c.slice(1)}</FilterChip>)}</div>
        <div className="row"><Chip icon={<Lock />}>Stays on your device</Chip><Chip tone="brand">Brand</Chip><Chip tone="success" icon={<Check />}>Done</Chip></div>
        <div className="row">{(['neutral', 'brand', 'success', 'warning', 'danger', 'info'] as const).map(t => <Badge key={t} tone={t}>{t}</Badge>)}</div>
      </Sec>

      <Sec title="Segmented control & tabs">
        <SegmentedControl label="Show" value={seg} onChange={setSeg} options={[{ value: 'month', label: 'This month' }, { value: 'year', label: 'This year' }]} />
        <Tabs label="Example" value={tab} onChange={setTab} tabs={[{ id: 'a', label: 'What it gives', content: <p>About $4 back for every $100 at restaurants.</p> }, { id: 'b', label: 'Free money', content: <p>$10 Uber money every month.</p> }, { id: 'c', label: 'Details', content: <p>Yearly fee: $325.</p> }]} />
      </Sec>

      <Sec title="Surfaces & stats">
        <div className="sg-grid">
          <Surface title="Coming up" description="Free money that runs out soon." action={<a href="#/styleguide">See all</a>} footer={<span className="small muted">Footer slot</span>}><p style={{ margin: 0 }}>Surface body.</p></Surface>
          <Surface tone="hero" title="Hero surface"><p style={{ margin: 0 }}>Used for the one thing that matters most on a screen.</p></Surface>
          <Surface tone="brand" title="Brand tint"><p style={{ margin: 0 }}>Tips and gentle highlights.</p></Surface>
          <Surface tone="sunken" title="Sunken"><p style={{ margin: 0 }}>Grouping inside other surfaces.</p></Surface>
        </div>
        <div className="year-stats"><Stat label="Used this year" value="$240" delta={{ value: '+$30', tone: 'up' }} /><Stat label="Still to use this year" value="$1,180" helper="across 4 cards" /><Stat label="Yearly fees" value="$1,190" /></div>
      </Sec>

      <Sec title="Progress">
        <div className="row" style={{ gap: 24 }}>
          <ProgressRing value={0} max={57} label="Empty" size={96}><span className="ring-big">0%</span></ProgressRing>
          <ProgressRing value={20} max={57} label="Some" size={96} tone="success"><span className="ring-big">35%</span></ProgressRing>
          <ProgressRing value={57} max={57} label="Full" size={96} tone="accent"><span className="ring-big">100%</span></ProgressRing>
        </div>
        <ProgressBar value={240} max={1200} label="Used this year" />
        <ProgressBar value={3} max={4} label="Brand" tone="brand" size="sm" />
      </Sec>

      <Sec title="Icon tiles (categories)">
        <div className="row">{Object.entries(CATEGORY_ICON).map(([id, c]) => <IconTile key={id} icon={c.icon} tint={c.tint} size={48} />)}</div>
      </Sec>

      <Sec title={`Card art — ${tuned.length} hand-tuned`}>
        <div className="sg-art">{tuned.map(c => <figure key={c.id}><CardArt card={c} /><figcaption>{shortName(c)}</figcaption></figure>)}</div>
        <h3>Fallback from hue</h3>
        <div className="sg-art">{others.map(c => <figure key={c.id}><CardArt card={c} /><figcaption>{shortName(c)}</figcaption></figure>)}</div>
        <h3>Sizes</h3>
        <div className="row" style={{ alignItems: 'flex-end' }}>{tuned[1] && <><CardArt card={tuned[1]} size="sm" /><CardArt card={tuned[1]} size="md" /><div style={{ width: 320 }}><CardArt card={tuned[1]} size="lg" /></div></>}</div>
      </Sec>

      <Sec title="Combobox (card search)">
        <div style={{ maxWidth: 560 }}>
          <Combobox<Card> label="Which cards do you have?" placeholder="Type a card, like Amex Gold" listLabel="Matching cards" search={q => searchCards(cards, q)} getKey={c => c.id}
            isSelected={c => picked.includes(c.id)} onSelect={c => setPicked(p => p.includes(c.id) ? p.filter(x => x !== c.id) : [...p, c.id])}
            recent={picked.map(id => cards.find(c => c.id === id)!).filter(Boolean)}
            renderOption={(c, s) => <><CardArt card={c} size="sm" /><span className="grow"><strong className="opt-name">{c.name}</strong><span className="opt-sub">{c.issuer}</span></span><span className={s.selected ? 'opt-state is-on' : 'opt-state'}>{s.selected ? 'Added' : 'Add'}</span></>} />
        </div>
      </Sec>

      <Sec title="Menu, tooltip, sheet, dialog, toast, command palette">
        <div className="row">
          <Menu label="More options for Amex Gold" items={[{ label: 'See details', icon: <Info /> }, { label: 'Remove', icon: <Trash2 />, tone: 'danger', onSelect: () => toast({ text: 'Removed Amex Gold', action: { label: 'Undo' } }) }]} />
          <span className="row" style={{ gap: 4 }}>What’s a point worth?<Tooltip label="What does this mean?">We count each point as worth about 1¢ — check “What are my points worth?” to change it.</Tooltip></span>
          <Button variant="secondary" onClick={() => setSheet(true)}>Open sheet</Button>
          <Button variant="secondary" onClick={() => setDialog(true)}>Open dialog</Button>
          <Button variant="secondary" onClick={() => toast({ text: 'Added Amex Gold', tone: 'success', action: { label: 'Undo' } })}>Show toast</Button>
          <Button variant="secondary" onClick={() => setPalette(true)}>Open search (⌘K)</Button>
        </div>
        <Sheet open={sheet} onClose={() => setSheet(false)} title="Remove Amex Gold?" description="You can add it back any time." footer={<><Button variant="danger" wide onClick={() => setSheet(false)}>Yes, remove it</Button><Button variant="ghost" wide onClick={() => setSheet(false)}>Keep it</Button></>}>
          <p>On phones this slides up from the bottom; swipe down to close.</p>
        </Sheet>
        <Sheet variant="dialog" open={dialog} onClose={() => setDialog(false)} title="A centered dialog"><p>Esc or the close button closes it. Focus stays inside.</p></Sheet>
        <CommandPalette open={palette} onClose={() => setPalette(false)} items={items} onSelect={() => {}} />
      </Sec>

      <Sec title="Disclosure & accordion">
        <Disclosure summary="Why?">This card gives 4 points for every $1. We count each point as worth about 1¢.</Disclosure>
        <Accordion items={[{ id: '1', summary: 'All the details', content: 'Raw facts, sources and when we last checked.' }, { id: '2', summary: 'Report a mistake', content: 'Tell us with the in-app form.' }]} />
      </Sec>

      <Sec title="Timeline">
        <Timeline label="Coming up" items={[
          { id: '1', tone: 'soon', when: 'Dec 31 · in 24 days', title: '$10 Uber money', meta: 'from your Amex Gold', icon: <IconTile icon={ShoppingCart} tint="amber" size={40} /> },
          { id: '2', when: 'Mar 31 · in 114 days', title: '$100 Resy money', meta: 'from your Amex Platinum', icon: <IconTile icon={ShoppingCart} tint="violet" size={40} /> },
          { id: '3', tone: 'done', when: 'Done', title: '$15 Uber money', meta: 'Used Dec 4' , icon: <IconTile icon={Check} tint="green" size={40} /> },
        ]} />
      </Sec>

      <Sec title="Bar compare">
        <BarCompare label="Your cards for groceries" format={v => `$${Number.isInteger(v) ? v : v.toFixed(2)}`} rows={[
          { id: 'g', label: 'Amex Gold', value: 4, highlight: true, lead: cards[1] && <CardArt card={cards[1]} size="sm" /> },
          { id: 'p', label: 'Sapphire Preferred', value: 1.25, lead: cards[11] && <CardArt card={cards[11]} size="sm" /> },
          { id: 'f', label: 'Freedom Unlimited', value: 1.5, lead: cards[13] && <CardArt card={cards[13]} size="sm" /> },
        ]} />
      </Sec>

      <Sec title="Empty states">
        <div className="sg-grid">{(['cards', 'search', 'gift', 'calendar', 'done', 'error', 'offline'] as Illustration[]).map(a => (
          <Surface key={a} padding="none"><EmptyState art={a} compact title={`“${a}” illustration`} action={a === 'cards' ? <Button variant="secondary" size="sm">Next step</Button> : undefined}>One friendly line about what to do next.</EmptyState></Surface>
        ))}</div>
      </Sec>

      <Sec title="Skeletons">
        <div className="sg-grid">
          <Surface><div className="row"><Skeleton circle width={40} height={40} /><div className="grow"><SkeletonText lines={2} /></div></div></Surface>
          <Surface><Skeleton height={120} radius={14} /></Surface>
        </div>
      </Sec>
    </div>
  );
}
