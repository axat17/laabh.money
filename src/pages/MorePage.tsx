import { Link } from 'react-router-dom';
import { Segmented } from 'antd';
import { ChevronRight, Monitor, Moon, Sun } from 'lucide-react';
import { MORE_NAV, type NavItem } from '../app/nav';
import { useThemeChoice, type ThemeChoice } from '../theme/mode';
import { TellUs } from '../components/Feedback';
import { IconTile, type Tint } from '../ui/icons';
import { PageHeader } from '../kit/PageHeader';
import { Panel } from '../kit/Panel';

/** Kept for older imports: [emoji, title, description, path]. Use MORE_NAV from src/app/nav.ts instead. */
export const MORE_ITEMS = MORE_NAV.map(i => ['', i.label, i.desc ?? '', i.to] as const);

const TINTS: Record<string, Tint> = {
  '/worth-it': 'green', '/more-to-get': 'amber', '/subscriptions': 'violet', '/report': 'sky', '/calendar': 'indigo', '/near-me': 'teal', '/planner': 'green', '/add-next': 'violet', '/compare': 'sky', '/trip': 'sky', '/rotating': 'amber',
  '/bonuses': 'rose', '/points': 'amber', '/transfers': 'teal', '/backup': 'green', '/about': 'slate', '/account': 'amber',
};
const HELP = ['/backup', '/about', '/account'];

function NavList({ items, label }: { items: NavItem[]; label: string }) {
  return (
    <Panel padding="none" as="nav" aria-label={label}>
      <ul className="pp-navlist more-list">
        {items.map(i => (
          <li key={i.to}><Link to={i.to} className="pp-navrow">
            <IconTile icon={i.icon} tint={TINTS[i.to] ?? 'indigo'} size={40} />
            <span className="grow"><strong className="pp-navrow-title">{i.label}</strong><span className="pp-navrow-sub">{i.desc}</span></span>
            <ChevronRight size={20} aria-hidden="true" className="pp-navrow-chev" />
          </Link></li>
        ))}
      </ul>
    </Panel>
  );
}

export default function MorePage() {
  const tools = MORE_NAV.filter(i => !HELP.includes(i.to));
  const help = MORE_NAV.filter(i => HELP.includes(i.to));
  const [choice, setChoice] = useThemeChoice();
  return (
    <div className="page page-narrow">
      <PageHeader title="More" what="Extra tools. You don’t need these to get started." />
      <section aria-labelledby="more-tools" className="more-sec">
        <h2 id="more-tools" className="pp-group-label">Tools</h2>
        <NavList items={tools} label="Tools" />
      </section>
      <section aria-labelledby="more-help" className="more-sec">
        <h2 id="more-help" className="pp-group-label">Your cards &amp; help</h2>
        <NavList items={help} label="Your cards and help" />
      </section>
      <section aria-labelledby="more-look" className="more-sec">
        <h2 id="more-look" className="pp-group-label">Colors</h2>
        <Panel>
          <Segmented block aria-label="Colors" value={choice} onChange={v => setChoice(v as ThemeChoice)} options={[
            { value: 'light', label: <span className="seg-l"><Sun size={16} aria-hidden="true" />Light</span> },
            { value: 'dark', label: <span className="seg-l"><Moon size={16} aria-hidden="true" />Dark</span> },
            { value: 'system', label: <span className="seg-l"><Monitor size={16} aria-hidden="true" />Like my device</span> },
          ]} />
        </Panel>
      </section>
      <p className="pp-small pp-muted more-foot"><Link to="/faq">Questions people ask</Link> · <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link> · <Link to="/disclaimer">Small print</Link><TellUs kind="other" context="more"> · Tell us something</TellUs></p>
    </div>
  );
}
