import type { ReactNode } from 'react';
import { usePageTitle } from '../lib/usePageTitle';

/**
 * Every page starts with this: optional eyebrow, a short serif title and one plain line "What is this?" (docs/UX-SPEC.md).
 * Also sets the browser tab title (pass `docTitle={false}` when the page sets its own).
 *   <PageHeader title="Free money" what="Tick it off when you use it." action={<Button …/>} />
 */
export function PageHeader({ title, what, eyebrow, action, children, docTitle, className, lead }: {
  /** Optional picture before the title (an IconTile). */ lead?: ReactNode;
  title: ReactNode; what?: ReactNode; eyebrow?: ReactNode; action?: ReactNode; children?: ReactNode;
  /** Tab title. Defaults to `title` when it is a string; false = leave it alone. */
  docTitle?: string | false; className?: string;
}) {
  usePageTitle(docTitle === false ? undefined : docTitle ?? (typeof title === 'string' ? title : undefined), docTitle === false);
  return (
    <header className={`pp-pagehead${className ? ' ' + className : ''}`}>
      {lead && <div className="pp-pagehead-lead">{lead}</div>}
      <div className="pp-pagehead-text">
        {eyebrow && <p className="pp-eyebrow">{eyebrow}</p>}
        <h1 className="pp-h1">{title}</h1>
        {what && <p className="pp-what">{what}</p>}
        {children}
      </div>
      {action && <div className="pp-pagehead-action">{action}</div>}
    </header>
  );
}
