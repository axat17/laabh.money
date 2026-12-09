// Lazy chunk: antd Menu (and Drawer on phones) are heavy and not needed to paint the first screen.
import { Drawer, Menu, type MenuProps } from 'antd';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Logo } from '../components/Logo';
import { MORE_NAV, TABS, activeTab } from './nav';
import { DEBT_NAV } from './debtNav';

function useMenu(): { items: MenuProps['items']; selected: string } {
  const { pathname } = useLocation();
  const item = (t: { to: string; label: string; short?: string; icon: typeof TABS[number]['icon'] }, short = false) =>
    ({ key: t.to, icon: <t.icon size={16} strokeWidth={1.75} aria-hidden="true" />, label: <Link to={t.to}>{short ? t.short ?? t.label : t.label}</Link> });
  return {
    items: [...TABS.map(t => item(t)), { type: 'divider' as const }, { type: 'group' as const, label: 'More', children: MORE_NAV.map(t => item(t, true)) }, { type: 'group' as const, label: 'Debt & loans', children: DEBT_NAV.map(t => item(t, true)) }],
    selected: MORE_NAV.some(t => t.to === pathname) ? pathname : DEBT_NAV.find(t => t.match!(pathname))?.to ?? activeTab(pathname),
  };
}

export default function NavMenu({ onNavigate }: { onNavigate?: () => void }) {
  const { items, selected } = useMenu();
  const nav = useNavigate();
  return <Menu mode="inline" items={items} selectedKeys={[selected]} aria-label="Main" style={{ borderInlineEnd: 0, flex: 1, overflowY: 'auto' }} onClick={({ key }) => { nav(key); onNavigate?.(); }} />;
}

export function NavDrawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <Drawer open={open} onClose={onClose} placement="left" size={280} title={<Logo />} closable={{ 'aria-label': 'Close menu' }} styles={{ body: { padding: 0, display: 'flex', flexDirection: 'column' } }}>
      <NavMenu onNavigate={onClose} />
      {children}
    </Drawer>
  );
}
