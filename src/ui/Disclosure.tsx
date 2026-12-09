// Compatibility layer: "Why?" / "See details" toggles = antd Collapse.
import type { ReactNode } from 'react';
import { Collapse } from 'antd';

const label = (summary: ReactNode, icon?: ReactNode) => <span className="ui-disclosure-label">{icon && <span aria-hidden="true" className="ui-disclosure-icon">{icon}</span>}{summary}</span>;
export function Disclosure({ summary, children, defaultOpen, className, icon }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean; className?: string; icon?: ReactNode }) {
  return <Collapse className={['ui-disclosure', className].filter(Boolean).join(' ')} expandIconPlacement="end" defaultActiveKey={defaultOpen ? ['x'] : []}
    items={[{ key: 'x', label: label(summary, icon), children: <div className="ui-disclosure-body">{children}</div> }]} />;
}
/** A stack of disclosures sharing one border. */
export function Accordion({ items }: { items: { id: string; summary: ReactNode; content: ReactNode; defaultOpen?: boolean }[] }) {
  return <Collapse className="ui-accordion" expandIconPlacement="end" defaultActiveKey={items.filter(i => i.defaultOpen).map(i => i.id)}
    items={items.map(i => ({ key: i.id, label: label(i.summary), children: <div className="ui-disclosure-body">{i.content}</div> }))} />;
}
