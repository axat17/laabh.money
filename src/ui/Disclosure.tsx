import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cx } from './cx';

/** "Why?" / "See details" toggle (native <details>, keyboard + screen-reader friendly). */
export function Disclosure({ summary, children, defaultOpen, className, icon }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean; className?: string; icon?: ReactNode }) {
  return (
    <details className={cx('ui-disclosure', className)} open={defaultOpen}>
      <summary>{icon && <span aria-hidden="true" className="ui-disclosure-icon">{icon}</span>}<span className="grow">{summary}</span><ChevronDown className="ui-disclosure-chev" size={18} aria-hidden="true" /></summary>
      <div className="ui-disclosure-body">{children}</div>
    </details>
  );
}
/** A stack of disclosures sharing one border. */
export function Accordion({ items }: { items: { id: string; summary: ReactNode; content: ReactNode; defaultOpen?: boolean }[] }) {
  return <div className="ui-accordion">{items.map(i => <Disclosure key={i.id} summary={i.summary} defaultOpen={i.defaultOpen}>{i.content}</Disclosure>)}</div>;
}
