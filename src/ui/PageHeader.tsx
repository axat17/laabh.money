import type { ReactNode } from 'react';
import { usePageTitle } from '../lib/usePageTitle';
import { cx } from './cx';

/**
 * Every page starts with this: optional eyebrow, a short title and one plain line "What is this?" (docs/UX-SPEC.md).
 * Also sets the browser tab title (pass `docTitle={false}` when the page sets its own).
 * <PageHeader title="Free money" what="Tick it off when you use it." action={<Button …/>} />
 */
export function PageHeader({ title, what, eyebrow, action, children, docTitle, className, lead }: {
  title: ReactNode; what?: ReactNode; eyebrow?: ReactNode; action?: ReactNode; children?: ReactNode;
  /** Tab title. Defaults to `title` when it is a string; false = leave it alone. */
  docTitle?: string | false; className?: string; lead?: ReactNode;
}) {
  usePageTitle(docTitle === false ? undefined : docTitle ?? (typeof title === 'string' ? title : undefined), docTitle === false);
  return (
    <header className={cx('ui-pagehead', className)}>
      {lead && <div className="ui-pagehead-lead">{lead}</div>}
      <div className="ui-pagehead-text">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {what && <p className="ui-pagehead-what">{what}</p>}
        {children}
      </div>
      {action && <div className="ui-pagehead-action">{action}</div>}
    </header>
  );
}
