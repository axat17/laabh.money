// Store alerts (Near me v2): favourite stores + the phone alert when you arrive. The alerts only work in the iOS/Android apps;
// on the website this page explains that and still lets you save places (they can follow you to the app if you sync).
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItem, ListText, Stack, Switch, Text, TextField, SelectOption } from '../ui';
import { Page, PageHeader, Section, useToast } from '../components/common';
import { useData } from '../lib/data';
import { favouriteFromMerchant, MAX_FAVOURITES } from '../lib/nearby/favourites';
import { getPosition, NearbyError } from '../lib/nearby';
import { useStoreAlerts } from '../lib/native/useStoreAlerts';
import type { AlertsState } from '../lib/native/alerts';
import { useWallet } from '../lib/useWallet';
import { StoreSearch } from './WhichCardPage';

const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'am' : 'pm'}`;
const hourOptions = Array.from({ length: 24 }, (_, h) => <SelectOption key={h} value={h}>{hourLabel(h)}</SelectOption>);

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
        <Alert severity="info"><Text style={{ fontWeight: 600 }}>Alerts need the PerkPilot app</Text>A website can’t watch for you arriving while it is closed, so alerts work in the iPhone and Android apps. You can still save your favourite stores here. If you sign in and sync, they will be waiting in the app.</Alert>
      )}

      <Section title="Alert me at my favourite stores" description="Your saved places stay on this phone. We never build a trail of where you go.">
        <Stack spacing={2}>
          <Switch disabled={!a.supported} checked={a.supported && a.prefs.on} onChange={(_, on) => (on ? setConsent(true) : void a.turnOff())}>Store alerts</Switch>
          {help && <Alert severity={help.type} role="alert" action={a.state === 'blocked' ? <Button size="small" onClick={() => void a.refresh()}>I changed it</Button> : <Button size="small" onClick={() => void a.turnOn()}>Continue</Button>}>{help.text}</Alert>}
          {a.supported && a.prefs.on && a.state === 'on' && (
            <>
              <Stack direction="row" spacing={1} style={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Switch checked={a.prefs.quiet.enabled} onChange={(_, enabled) => a.setQuiet({ enabled })}>Quiet hours, no alerts from</Switch>
                <TextField select label="Quiet hours start" style={{ width: 120 }} disabled={!a.prefs.quiet.enabled} value={a.prefs.quiet.startHour} onChange={e => a.setQuiet({ startHour: Number(e.target.value) })}>{hourOptions}</TextField>
                <Text>to</Text>
                <TextField select label="Quiet hours end" style={{ width: 120 }} disabled={!a.prefs.quiet.enabled} value={a.prefs.quiet.endHour} onChange={e => a.setQuiet({ endHour: Number(e.target.value) })}>{hourOptions}</TextField>
              </Stack>
              <Button variant="outlined" style={{ alignSelf: 'flex-start' }} onClick={() => void a.test().then(() => toast({ text: 'Test alert sent. It should appear in a moment.', tone: 'success' }))}>Test alert now</Button>
            </>
          )}
          <Text variant="body2" color="secondary">Alerts are best effort. Your phone may show one late, or miss one, and GPS can be off by a block. At most one alert per store every 4 hours.</Text>
        </Stack>
      </Section>

      <Section title={`Favourite stores (${favs.length} of ${MAX_FAVOURITES})`} description={<>Add them from <RouterLink to="/near-me">Stores near me</RouterLink> with “Remind me here”, or save one below where you are now.</>}>
        {favs.length ? (
          <List aria-label="Favourite stores">
            {favs.map(f => (
              <ListItem key={f.id} divider secondaryAction={<Button color="error" aria-label={`Remove ${f.name}`} onClick={() => actions.removeFavourite(f.id)}>Remove</Button>}>
                <ListText primary={f.name} secondary="Alert within about 150 m" bold />
              </ListItem>
            ))}
          </List>
        ) : <Text color="secondary">No favourite stores yet.</Text>}
        <Stack spacing={1} style={{ marginTop: 16 }}>
          <StoreSearch id="fav-search" label="Add a store by name" onPick={m => setPicked(m.name)} />
          {picked && <Text>Chosen: <strong>{picked}</strong></Text>}
          <Button variant="contained" style={{ alignSelf: 'flex-start' }} disabled={!picked || full || busy} onClick={() => void save()}>Save it where I am now</Button>
          {full && <Text color="warning">That’s the most (15). Remove one to add another.</Text>}
          <Text variant="body2" color="secondary">Uses your location once, when you tap. We keep the place rounded to about 100 m.</Text>
        </Stack>
      </Section>

      <Dialog open={consent} onClose={() => setConsent(false)} aria-labelledby="consent-title">
        <DialogTitle id="consent-title">Alert me at my favourite stores?</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5}>
            <Text><strong>What:</strong> PerkPilot uses your phone’s location in the background, even when the app is closed, to notice when you arrive at the stores you saved.</Text>
            <Text><strong>Why:</strong> to show an alert such as “You’re at Costco. Use your Sapphire Preferred: $4 back per $100.”</Text>
            <Text><strong>Only your places:</strong> it watches just the stores you chose, at most 15. It does not track where else you go, and it keeps no history.</Text>
            <Text><strong>Never leaves your phone:</strong> your saved places and your location stay on this phone. (If you sign in and sync, only the stores you saved are synced, never your location.)</Text>
            <Text><strong>Your phone will ask next.</strong> Please choose “Always” for location and allow notifications.</Text>
            <Text color="secondary">Turn it off any time with the switch on this page, or in your phone’s Settings.</Text>
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setConsent(false)}>Not now</Button><Button variant="contained" onClick={() => void agree()}>Agree and continue</Button></DialogActions>
      </Dialog>
    </Page>
  );
}
