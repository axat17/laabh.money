import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { MORE_NAV } from '../app/nav';
import { PageIntro } from '../components/ui';
import { IconTile } from '../ui/icons';

/** Kept for older imports: [emoji, title, description, path]. Use MORE_NAV from src/app/nav.ts instead. */
export const MORE_ITEMS = MORE_NAV.map(i => ['', i.label, i.desc ?? '', i.to] as const);

export default function MorePage() {
  return (
    <div className="stack">
      <PageIntro title="More" what="Extra tools. You don’t need these to get started." />
      <ul className="more-list">
        {MORE_NAV.map(i => (
          <li key={i.to}><Link to={i.to}><IconTile icon={i.icon} tint="indigo" size={40} /><span className="grow"><strong>{i.label}</strong><span className="ml-desc">{i.desc}</span></span><ChevronRight size={20} aria-hidden="true" className="ml-chev" /></Link></li>
        ))}
      </ul>
    </div>
  );
}
