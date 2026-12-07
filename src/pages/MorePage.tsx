import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { MORE_NAV, type NavItem } from '../app/nav';
import { IconTile, type Tint } from '../ui/icons';
import { PageHeader } from '../ui/PageHeader';
import { Surface } from '../ui/Surface';

/** Kept for older imports: [emoji, title, description, path]. Use MORE_NAV from src/app/nav.ts instead. */
export const MORE_ITEMS = MORE_NAV.map(i => ['', i.label, i.desc ?? '', i.to] as const);

const TINTS: Record<string, Tint> = {
  '/calendar': 'indigo', '/planner': 'green', '/add-next': 'violet', '/compare': 'sky', '/trip': 'sky', '/rotating': 'amber',
  '/bonuses': 'rose', '/points': 'amber', '/transfers': 'teal', '/backup': 'green', '/about': 'slate',
};
const HELP = ['/backup', '/about'];

function NavList({ items, label }: { items: NavItem[]; label: string }) {
  return (
    <Surface padding="none" title={undefined} as="nav" aria-label={label}>
      <ul className="ui-list is-nav more-list">
        {items.map(i => (
          <li key={i.to}><Link to={i.to} className="ui-row">
            <span className="ui-row-lead"><IconTile icon={i.icon} tint={TINTS[i.to] ?? 'indigo'} size={40} /></span>
            <span className="ui-row-main"><strong className="ui-row-title">{i.label}</strong><span className="ui-row-sub">{i.desc}</span></span>
            <ChevronRight size={20} aria-hidden="true" className="ui-row-chev" />
          </Link></li>
        ))}
      </ul>
    </Surface>
  );
}

export default function MorePage() {
  const tools = MORE_NAV.filter(i => !HELP.includes(i.to));
  const help = MORE_NAV.filter(i => HELP.includes(i.to));
  return (
    <div className="page page-narrow">
      <PageHeader title="More" what="Extra tools. You don’t need these to get started." />
      <section aria-labelledby="more-tools" className="more-sec">
        <h2 id="more-tools" className="group-label">Tools</h2>
        <NavList items={tools} label="Tools" />
      </section>
      <section aria-labelledby="more-help" className="more-sec">
        <h2 id="more-help" className="group-label">Your cards &amp; help</h2>
        <NavList items={help} label="Your cards and help" />
      </section>
      <p className="small muted more-foot"><Link to="/faq">Questions people ask</Link> · <Link to="/privacy">Privacy</Link> · <Link to="/disclaimer">Small print</Link></p>
    </div>
  );
}
