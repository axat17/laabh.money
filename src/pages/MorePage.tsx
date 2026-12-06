import { Link } from 'react-router-dom';
import { PageIntro } from '../components/ui';

export const MORE_ITEMS = [
  ['📅', 'Reminders calendar', 'See when your free money runs out, month by month.', '/calendar'],
  ['🧮', 'Find my best card combo', 'Tell us roughly what you spend. See what your cards earn you.', '/planner'],
  ['➕', 'Which card should I get next?', 'See which new card would add the most for you.', '/add-next'],
  ['⚖️', 'Compare two cards', 'Put cards side by side.', '/compare'],
  ['✈️', 'Planning a trip or big purchase?', 'Pick the best card for it.', '/trip'],
  ['🔄', 'Bonus stores that change every 3 months', 'For cards like Discover it and Chase Freedom Flex.', '/rotating'],
  ['🎉', 'Welcome bonus tracker', 'Keep track of spending for a new card’s welcome bonus.', '/bonuses'],
  ['💰', 'What are my points worth?', 'Turn your points into dollars.', '/points'],
  ['🗺️', 'Turn points into flights & hotels', 'See where your points can go.', '/transfers'],
  ['💾', 'Save or move my cards', 'Make a backup or send your cards to another phone.', '/backup'],
  ['ℹ️', 'How Laabh works', 'What we do, privacy, and questions people ask.', '/about'],
] as const;

export default function MorePage() {
  return (
    <div className="stack">
      <PageIntro emoji="☰" title="More" what="Extra tools. You don’t need these to get started." />
      <ul className="more-list">
        {MORE_ITEMS.map(([e, t, d, to]) => (
          <li key={to}><Link to={to}><span className="ml-emoji" aria-hidden="true">{e}</span><span><strong>{t}</strong><span className="ml-desc">{d}</span></span></Link></li>
        ))}
      </ul>
    </div>
  );
}
