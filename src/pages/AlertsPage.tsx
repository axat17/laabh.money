// Store alerts (Near me v2): favourite stores + the phone alert when you arrive. The alerts only work in the iOS/Android apps;
// on the website this page explains that and still lets you save places (they can follow you to the app if you sync).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Flex, List, Select, Switch, Typography } from '../components/kit';
import { BellRing, MapPin, Smartphone, Trash2 } from 'lucide-react';
import { Page, useToast } from '../components/common';
import { Block, PageHeader, Sheet } from '../components/blocks';
import { useData } from '../lib/data';
import { favouriteFromMerchant, MAX_FAVOURITES } from '../lib/nearby/favourites';
import { getPosition, NearbyError } from '../lib/nearby';
import { useStoreAlerts } from '../lib/native/useStoreAlerts';
import type { AlertsState } from '../lib/native/alerts';
import { useWallet } from '../lib/useWallet';
import { StoreSearch } from './WhichCardPage';

const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'am' : 'pm'}`;
const HOURS = Array.from({ length: 24 }, (_, h) => ({ value: h, label: hourLabel(h) }));

const STATE_HELP: Partial<Record<AlertsState, { type: 'warning' | 'info'; text: string }>> = {
  blocked: { type: 'warning', text: 'Your phone is blocking location or notifications for PerkPilot, so alerts can’t work yet. Open your phone’s Settings, then PerkPilot, then set Location to “Always” and turn Notifications on. Then come back here.' },
  'needs-always': { type: 'warning', text: 'One more step: when your phone asks, choose “Always” for location. Without it, we can’t notice you arriving while the app is closed.' },
  'needs-notifications': { type: 'warning', text: 'Last step: allow notifications so we can show the alert.' },
};

export default function AlertsPage() {
  const { wallet, actions } = useWallet();
  const { merchants } = useData();
  const a = useStoreAlerts();
  const toast = useToast();
  const [consent, setConsent] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const favs = wallet.favourites;
  const full = favs.length >= MAX_FAVOURITES;

  const save = async () => {
    const m = merchants.find(x => x.name === picked);
    if (!m) return;
    setBusy(true);
    try {
      const at = await getPosition();
      actions.addFavourite(favouriteFromMerchant(m, { lat: at.lat, lng: at.lon }));
      toast({ text: `Saved ${m.name} here.`, tone: 'success' });
      setPicked(null);
    } catch (e) { toast({ text: e instanceof NearbyError && e.kind === 'denied' ? 'We need your location to save this place. You can turn it on in your settings.' : 'We couldn’t find where you are. Try again.' }); }
    finally { setBusy(false); }
  };
  const agree = async () => { setConsent(false); const s = await a.turnOn(); toast({ text: s === 'on' ? 'Store alerts are on.' : 'Almost done. See the note below.', tone: s === 'on' ? 'success' : 'default' }); };
  const help = STATE_HELP[a.state];

  return (
    <Page narrow>
      <PageHeader title="Store alerts" what="Pick up to 15 favourite stores. When you arrive at one, your phone shows which card to use there." />

      {!a.supported && (
        <Alert type="info" showIcon icon={<Smartphone aria-hidden="true" />} title="Alerts need the PerkPilot app"
          description="A website can’t watch for you arriving while it is closed, so alerts work in the iPhone and Android apps. You can still save your favourite stores here. If you sign in and sync, they will be waiting in the app." />
      )}

      <Block title="Alert me at my favourite stores" description="Your saved places stay on this phone. We never build a trail of where you go.">
        <Flex vertical gap={16}>
          <Flex align="center" justify="space-between" gap={12}>
            <Typography.Text id="alerts-switch-label" strong>Store alerts</Typography.Text>
            <Switch aria-labelledby="alerts-switch-label" disabled={!a.supported} checked={a.supported && a.prefs.on} onChange={on => (on ? setConsent(true) : void a.turnOff())} />
          </Flex>
          {help && <Alert type={help.type} showIcon role="alert" title={help.text} action={a.state === 'blocked' ? <Button size="small" onClick={() => void a.refresh()}>I changed it</Button> : <Button size="small" onClick={() => void a.turnOn()}>Continue</Button>} />}
          {a.supported && a.prefs.on && a.state === 'on' && (
            <>
              <Flex align="center" gap={8} wrap>
                <Switch aria-labelledby="quiet-label" checked={a.prefs.quiet.enabled} onChange={enabled => a.setQuiet({ enabled })} />
                <Typography.Text id="quiet-label">Quiet hours, no alerts from</Typography.Text>
                <Select aria-label="Quiet hours start" size="small" style={{ width: 90 }} disabled={!a.prefs.quiet.enabled} value={a.prefs.quiet.startHour} options={HOURS} onChange={startHour => a.setQuiet({ startHour })} />
                <Typography.Text>to</Typography.Text>
                <Select aria-label="Quiet hours end" size="small" style={{ width: 90 }} disabled={!a.prefs.quiet.enabled} value={a.prefs.quiet.endHour} options={HOURS} onChange={endHour => a.setQuiet({ endHour })} />
              </Flex>
              <Button icon={<BellRing size={16} aria-hidden="true" />} style={{ alignSelf: 'flex-start' }} onClick={() => void a.test().then(() => toast({ text: 'Test alert sent. It should appear in a moment.', tone: 'success' }))}>Test alert now</Button>
            </>
          )}
          <Typography.Text type="secondary">Alerts are best effort. Your phone may show one late, or miss one, and GPS can be off by a block. At most one alert per store every 4 hours.</Typography.Text>
        </Flex>
      </Block>

      <Block title={`Favourite stores (${favs.length} of ${MAX_FAVOURITES})`} description={<>Add them from <Link to="/near-me">Stores near me</Link> with “Remind me here”, or save one below where you are now.</>}>
        {favs.length ? (
          <List aria-label="Favourite stores" dataSource={favs} renderItem={f => (
            <List.Item key={f.id} actions={[<Button key="rm" danger icon={<Trash2 size={16} aria-hidden="true" />} aria-label={`Remove ${f.name}`} onClick={() => actions.removeFavourite(f.id)}>Remove</Button>]}>
              <List.Item.Meta avatar={<MapPin size={18} aria-hidden="true" />} title={f.name} description="Alert within about 150 m" />
            </List.Item>
          )} />
        ) : <Typography.Paragraph type="secondary">No favourite stores yet.</Typography.Paragraph>}
        <Flex vertical gap={8} style={{ marginTop: 16 }}>
          <StoreSearch id="fav-search" label="Add a store by name" onPick={m => setPicked(m.name)} />
          {picked && <Typography.Text>Chosen: <strong>{picked}</strong></Typography.Text>}
          <Button type="primary" style={{ alignSelf: 'flex-start' }} disabled={!picked || full} loading={busy} onClick={() => void save()}>Save it where I am now</Button>
          {full && <Typography.Text type="warning">That’s the most (15). Remove one to add another.</Typography.Text>}
          <Typography.Text type="secondary">Uses your location once, when you tap. We keep the place rounded to about 100 m.</Typography.Text>
        </Flex>
      </Block>

      <Sheet open={consent} onClose={() => setConsent(false)} title="Alert me at my favourite stores?"
        footer={<><Button type="primary" block onClick={() => void agree()}>Agree and continue</Button><Button block onClick={() => setConsent(false)}>Not now</Button></>}>
        <Flex vertical gap={8}>
          <Typography.Paragraph><strong>What:</strong> PerkPilot uses your phone’s location in the background, even when the app is closed, to notice when you arrive at the stores you saved.</Typography.Paragraph>
          <Typography.Paragraph><strong>Why:</strong> to show an alert such as “You’re at Costco. Use your Sapphire Preferred: $4 back per $100.”</Typography.Paragraph>
          <Typography.Paragraph><strong>Only your places:</strong> it watches just the stores you chose, at most 15. It does not track where else you go, and it keeps no history.</Typography.Paragraph>
          <Typography.Paragraph><strong>Never leaves your phone:</strong> your saved places and your location stay on this phone. (If you sign in and sync, only the stores you saved are synced, never your location.)</Typography.Paragraph>
          <Typography.Paragraph><strong>Your phone will ask next.</strong> Please choose “Always” for location and allow notifications.</Typography.Paragraph>
          <Typography.Paragraph type="secondary">Turn it off any time with the switch on this page, or in your phone’s Settings.</Typography.Paragraph>
        </Flex>
      </Sheet>
    </Page>
  );
}
