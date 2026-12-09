// Heavier shared building blocks (Card, answer panel, sheet, bar list, page header). Kept apart from common.tsx so the first download stays small.
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePageTitle } from '../lib/usePageTitle';
import { OnPanelContext } from './CardArt';
import { Card, Flex, Progress, Tag, Typography, List, Modal } from './kit';

/** A card with an optional one-line description under its title. */
export function Block({ title, description, extra, children, className, ...rest }: {
  title?: ReactNode; description?: ReactNode; extra?: ReactNode; children?: ReactNode; size?: 'small' | 'default'; id?: string; 'aria-labelledby'?: string; 'data-testid'?: string; role?: string; className?: string;
}) {
  return (
    <Card title={title ? <Typography.Title level={2} className="text-base leading-6">{title}</Typography.Title> : undefined} extra={extra} className={className} {...rest}>
      {description && <Typography.Paragraph type="secondary" className="mb-3 text-sm">{description}</Typography.Paragraph>}
      {children}
    </Card>
  );
}

/** "Nothing here yet" block with a title, one line and the next step. */
export function EmptyBlock({ title, children, action, role }: { title: ReactNode; children?: ReactNode; action?: ReactNode; role?: 'status' | 'alert' }) {
  return (
    <Card role={role}>
      <div className="flex flex-col items-center gap-3 px-2 py-4 text-center">
        <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-full bg-accent"><span className="size-3 rounded-full bg-gold" /></span>
        <Flex vertical gap={4}><Typography.Text strong data-testid="empty-title">{title}</Typography.Text>{children && <Typography.Text type="secondary" data-empty-description="">{children}</Typography.Text>}</Flex>
        {action}
      </div>
    </Card>
  );
}

/** Small icon square for lists, in the brand tint. */
export function TileIcon({ icon: Icon, size = 40 }: { icon: LucideIcon; size?: number }) {
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center rounded-xl bg-accent text-foreground" style={{ width: size, height: size }}>
      <Icon size={Math.round(size * 0.5)} strokeWidth={1.75} className="text-gold-text" />
    </span>
  );
}

/**
 * The ONE rich element on a screen: a navy panel (ivory text, champagne highlights). Inside it the colour tokens are re-scoped (see .pp-panel in
 * src/styles/index.css), so Typography, Progress, Inputs and Buttons just work on it, in light and dark mode.
 */
export function AnswerPanel({ children, label, className, ...rest }: { children: ReactNode; label?: string; className?: string; 'aria-labelledby'?: string; 'data-testid'?: string }) {
  return (
    <div className={cn('pp-panel rounded-2xl border p-5 shadow-[var(--shadow-card)] sm:p-6', className)} role={label || rest['aria-labelledby'] ? 'region' : undefined} aria-label={label} {...rest}>
      <OnPanelContext.Provider value>{children}</OnPanelContext.Provider>
    </div>
  );
}

// ---------------------------------------------------------------- "a panel over the page": bottom sheet on phones, dialog elsewhere
export function Sheet({ open, onClose, title, description, children, footer, width = 480 }: {
  open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; children?: ReactNode; footer?: ReactNode; width?: number;
}) {
  return (
    <Modal open={open} onCancel={onClose} title={title} width={width} sheet footer={footer ? <Flex vertical gap={8}>{footer}</Flex> : null}>
      {description && <Typography.Paragraph type="secondary">{description}</Typography.Paragraph>}
      {children}
    </Modal>
  );
}

export interface BarRow { id: string; label: ReactNode; value: number; lead?: ReactNode; highlight?: boolean; note?: ReactNode }
/** "$ back per $100" comparisons. Bars scale to the biggest value; the number is always shown as text (and never wraps). */
export function BarList({ rows, format, label }: { rows: BarRow[]; format: (v: number) => string; label: string }) {
  const top = Math.max(...rows.map(r => r.value), 0.0001);
  return (
    <List aria-label={label} dataSource={rows} renderItem={r => (
      <List.Item key={r.id}>
        <Flex vertical gap={8} style={{ width: '100%' }}>
          <Flex justify="space-between" align="center" gap={12}>
            <Flex align="center" gap={12} style={{ minWidth: 0, flex: 1 }}>{r.lead}<Typography.Text strong={r.highlight} className="min-w-0 break-words">{r.label}</Typography.Text>{r.highlight && <Tag color="success" className="shrink-0">Best</Tag>}</Flex>
            <Typography.Text strong data-testid="bar-value" className="shrink-0 whitespace-nowrap tabular-nums">{format(r.value)}</Typography.Text>
          </Flex>
          <Progress percent={Math.max(2, (r.value / top) * 100)} showInfo={false} size="small" status={r.highlight ? 'success' : 'normal'} aria-hidden="true" />
          {r.note && <Typography.Text type="secondary" className="text-xs">{r.note}</Typography.Text>}
        </Flex>
      </List.Item>
    )} />
  );
}

/** Every page starts with this (docs/UX-SPEC.md): a short title and one plain line "What is this?". Also sets the tab title. */
export function PageHeader({ title, what, eyebrow, extra, docTitle }: {
  title: ReactNode; what?: ReactNode; eyebrow?: ReactNode; extra?: ReactNode; docTitle?: string | false;
}) {
  usePageTitle(docTitle === false ? undefined : docTitle ?? (typeof title === 'string' ? title : undefined), docTitle === false);
  return (
    <Flex justify="space-between" align="flex-start" wrap gap={12}>
      <div style={{ minWidth: 0, flex: 1 }}>
        {eyebrow && <Typography.Text type="secondary" className="text-sm">{eyebrow}</Typography.Text>}
        <Typography.Title level={1}>{title}</Typography.Title>
        {what && <Typography.Paragraph type="secondary" data-testid="page-what" className="mt-1">{what}</Typography.Paragraph>}
      </div>
      {extra}
    </Flex>
  );
}
