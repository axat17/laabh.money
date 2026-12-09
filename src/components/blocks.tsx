// Heavier stock-antd wrappers (Card, Modal/Drawer, List, Progress). Kept apart from common.tsx so the first download stays small.
import { useMemo, type ReactNode } from 'react';
import { Avatar, Card, ConfigProvider, Drawer, Empty, Flex, Grid, List, Modal, Progress, Tag, Typography, theme } from 'antd';
import type { LucideIcon } from 'lucide-react';
import { usePageTitle } from '../lib/usePageTitle';
import { palette } from '../theme/palette';
import { useTheme } from '../theme/mode';

/** A card with an optional one-line description under its title. */
export function Block({ title, description, extra, children, ...rest }: {
  title?: ReactNode; description?: ReactNode; extra?: ReactNode; children?: ReactNode; size?: 'small' | 'default'; id?: string; 'aria-labelledby'?: string; 'data-testid'?: string; role?: string; className?: string;
}) {
  return (
    <Card title={title ? <Typography.Title level={2} style={{ margin: 0, fontSize: 16 }}>{title}</Typography.Title> : undefined} extra={extra} {...rest}>
      {description && <Typography.Paragraph type="secondary">{description}</Typography.Paragraph>}
      {children}
    </Card>
  );
}

/** "Nothing here yet" block (antd Empty) with a title, one line and the next step. */
export function EmptyBlock({ title, children, action, role }: { title: ReactNode; children?: ReactNode; action?: ReactNode; role?: 'status' | 'alert' }) {
  return (
    <Card role={role}><Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={<Flex vertical gap={4}><Typography.Text strong>{title}</Typography.Text>{children && <Typography.Text type="secondary">{children}</Typography.Text>}</Flex>}>{action}</Empty></Card>
  );
}

/** Small icon square for lists (antd Avatar in the brand tint). */
export function TileIcon({ icon: Icon, size = 32 }: { icon: LucideIcon; size?: number }) {
  const { token } = theme.useToken();
  return <Avatar shape="square" size={size} aria-hidden="true" style={{ background: token.colorPrimaryBg, color: token.colorPrimary, flex: 'none' }} icon={<Icon size={Math.round(size * 0.55)} strokeWidth={1.75} />} />;
}

/**
 * The ONE rich element on a screen: a Harbor Teal panel. Everything inside uses dark-algorithm tokens with copper highlights,
 * so antd Typography, Progress, Steps, Inputs and Buttons just work on it, in light and dark mode.
 */
export function AnswerPanel({ children, label, className, ...rest }: { children: ReactNode; label?: string; className?: string; 'aria-labelledby'?: string; 'data-testid'?: string }) {
  const [mode] = useTheme();
  const p = palette[mode];
  const th = useMemo(() => ({
    algorithm: theme.darkAlgorithm, cssVar: { key: 'pp-panel' }, hashed: false,
    token: {
      colorPrimary: p.panelCopper, colorLink: p.panelCopper, colorText: p.onPanel, colorTextHeading: p.onPanel, colorTextSecondary: p.onPanelMuted, colorTextTertiary: p.onPanelMuted,
      colorBgContainer: 'rgba(255,255,255,.08)', colorBgElevated: '#17302F', colorBorder: 'rgba(250,246,238,.28)', colorSplit: 'rgba(250,246,238,.16)', colorTextLightSolid: '#14201F',
    },
    components: { Button: { primaryColor: '#14201F', colorPrimaryHover: '#EBAF6F', colorPrimaryActive: '#C98B3C', defaultGhostColor: p.onPanel, defaultGhostBorderColor: 'rgba(250,246,238,.5)' }, Progress: { remainingColor: 'rgba(250,246,238,.2)' } },
  }), [p]);
  return (
    <ConfigProvider theme={th}>
      <Card className={className} aria-label={label} style={{ background: p.panel, borderColor: p.panel, color: p.onPanel }} {...rest}>{children}</Card>
    </ConfigProvider>
  );
}
// ---------------------------------------------------------------- "a panel over the page": bottom Drawer on phones, Modal elsewhere
export function Sheet({ open, onClose, title, description, children, footer, width = 480 }: {
  open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; children?: ReactNode; footer?: ReactNode; width?: number;
}) {
  const phone = !Grid.useBreakpoint().md;
  const body = <>{description && <Typography.Paragraph type="secondary">{description}</Typography.Paragraph>}{children}</>;
  const foot = footer ? <Flex vertical gap={8}>{footer}</Flex> : null;
  if (phone) return <Drawer open={open} onClose={onClose} placement="bottom" title={title} footer={foot} size="auto" closable={{ 'aria-label': 'Close' }} destroyOnHidden>{body}</Drawer>;
  return <Modal open={open} onCancel={onClose} title={title} footer={foot} width={width} centered closable={{ 'aria-label': 'Close' }} destroyOnHidden>{body}</Modal>;
}

export interface BarRow { id: string; label: ReactNode; value: number; lead?: ReactNode; highlight?: boolean; note?: ReactNode }
/** "$ back per $100" comparisons: antd List + Progress. Bars scale to the biggest value; the number is always shown as text. */
export function BarList({ rows, format, label }: { rows: BarRow[]; format: (v: number) => string; label: string }) {
  const top = Math.max(...rows.map(r => r.value), 0.0001);
  return (
    <List aria-label={label} dataSource={rows} renderItem={r => (
      <List.Item>
        <Flex vertical gap={4} style={{ width: '100%' }}>
          <Flex justify="space-between" align="center" gap={8}>
            <Flex align="center" gap={8} style={{ minWidth: 0 }}>{r.lead}<Typography.Text strong={r.highlight} ellipsis>{r.label}</Typography.Text>{r.highlight && <Tag color="success" style={{ margin: 0 }}>Best</Tag>}</Flex>
            <Typography.Text strong>{format(r.value)}</Typography.Text>
          </Flex>
          <Progress percent={Math.max(2, (r.value / top) * 100)} showInfo={false} size="small" status={r.highlight ? 'success' : 'normal'} aria-hidden="true" />
          {r.note && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{r.note}</Typography.Text>}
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
        {eyebrow && <Typography.Text type="secondary">{eyebrow}</Typography.Text>}
        <Typography.Title level={1} style={{ margin: 0 }}>{title}</Typography.Title>
        {what && <Typography.Paragraph type="secondary" style={{ margin: '4px 0 0' }}>{what}</Typography.Paragraph>}
      </div>
      {extra}
    </Flex>
  );
}

