import { Link } from 'react-router-dom';
import { Card, Flex, List, Segmented, Switch, Typography } from '../components/kit';
import { ChevronRight, Monitor, Moon, Sun } from 'lucide-react';
import { MORE_NAV, type NavItem } from '../app/nav';
import { DEBT_NAV } from '../app/debtNav';
import { Page } from '../components/common';
import { Block, PageHeader, TileIcon } from '../components/blocks';
import { TellUs } from '../components/Feedback';
import { useWallet } from '../lib/useWallet';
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
  const { wallet, actions } = useWallet();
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
      <section aria-labelledby="pictures">
        <Typography.Title level={2} id="pictures">Card pictures</Typography.Title>
        <Block>
          <Flex align="center" justify="space-between" gap={12}>
            <label htmlFor="show-pictures"><strong>Show real card pictures</strong><br /><Typography.Text type="secondary">Each picture loads from the card’s bank website, so the bank can see your device’s address. Nothing about your cards is sent. Off: no pictures are requested.</Typography.Text></label>
            <Switch id="show-pictures" style={{ minHeight: 28, minWidth: 48, flex: "none" }} checked={wallet.settings.showPictures} onChange={v => actions.setSettings({ showPictures: v })} />
          </Flex>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>Card pictures belong to their issuers.</Typography.Text>
        </Block>
      </section>
      <Typography.Text type="secondary"><Link to="/faq">Questions people ask</Link> · <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link> · <Link to="/disclaimer">Small print</Link><TellUs kind="other" context="more"> · Tell us something</TellUs></Typography.Text>
    </Page>
  );
}
