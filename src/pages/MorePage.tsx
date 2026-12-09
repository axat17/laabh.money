import { Link } from 'react-router-dom';
import { Card, List, Segmented, Typography } from 'antd';
import { ChevronRight, Monitor, Moon, Sun } from 'lucide-react';
import { MORE_NAV, type NavItem } from '../app/nav';
import { DEBT_NAV } from '../app/debtNav';
import { Page } from '../components/common';
import { Block, PageHeader, TileIcon } from '../components/blocks';
import { TellUs } from '../components/Feedback';
import { useThemeChoice, type ThemeChoice } from '../theme/mode';

/** Kept for older imports: [emoji, title, description, path]. Use MORE_NAV from src/app/nav.ts instead. */
export const MORE_ITEMS = MORE_NAV.map(i => ['', i.label, i.desc ?? '', i.to] as const);
const HELP = ['/backup', '/about', '/account'];

function NavList({ items, label }: { items: NavItem[]; label: string }) {
  return (
    <Card styles={{ body: { padding: '0 16px' } }}>
      <nav aria-label={label}>
        <List dataSource={items} renderItem={i => (
          <List.Item extra={<ChevronRight size={16} aria-hidden="true" />}>
            <List.Item.Meta avatar={<TileIcon icon={i.icon} />} title={<Link to={i.to}>{i.label}</Link>} description={i.desc} />
          </List.Item>
        )} />
      </nav>
    </Card>
  );
}

export default function MorePage() {
  const tools = MORE_NAV.filter(i => !HELP.includes(i.to));
  const help = MORE_NAV.filter(i => HELP.includes(i.to));
  const [choice, setChoice] = useThemeChoice();
  return (
    <Page narrow>
      <PageHeader title="More" what="Extra tools. You don’t need these to get started." />
      <section aria-labelledby="more-tools"><Typography.Title level={2} id="more-tools">Tools</Typography.Title><NavList items={tools} label="Tools" /></section>
      <section aria-labelledby="more-debt"><Typography.Title level={2} id="more-debt">Debt &amp; loans</Typography.Title><NavList items={DEBT_NAV} label="Debt and loans" /></section>
      <section aria-labelledby="more-help"><Typography.Title level={2} id="more-help">Your cards &amp; help</Typography.Title><NavList items={help} label="Your cards and help" /></section>
      <section aria-labelledby="more-look">
        <Typography.Title level={2} id="more-look">Colors</Typography.Title>
        <Block>
          <Segmented block aria-label="Colors" value={choice} onChange={v => setChoice(v as ThemeChoice)} options={[
            { value: 'light', label: 'Light', icon: <Sun size={14} aria-hidden="true" /> },
            { value: 'dark', label: 'Dark', icon: <Moon size={14} aria-hidden="true" /> },
            { value: 'system', label: 'Like my device', icon: <Monitor size={14} aria-hidden="true" /> },
          ]} />
        </Block>
      </section>
      <Typography.Text type="secondary"><Link to="/faq">Questions people ask</Link> · <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link> · <Link to="/disclaimer">Small print</Link><TellUs kind="other" context="more"> · Tell us something</TellUs></Typography.Text>
    </Page>
  );
}
