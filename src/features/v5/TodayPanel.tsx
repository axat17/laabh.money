import { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import CalendarIcon from '@mui/icons-material/EventOutlined';
import BulbIcon from '@mui/icons-material/LightbulbOutlined';
import SparklesIcon from '@mui/icons-material/AutoAwesome';
import { Section } from '../../components/common';
import { useOwnedCards, useValuationCtx } from '../../components/walletUi';
import { buildInstances } from '../../lib/benefits';
import { useData } from '../../lib/data';
import { useToday } from '../../lib/useToday';
import { useWallet } from '../../lib/useWallet';
import { todayItems } from '../../lib/v5/today';
import { useSpend } from './shared';

const ICON = { ending: CalendarIcon, best: SparklesIcon, tip: BulbIcon } as const;

/** Home "Today": 1-3 rule-based items. Hidden for the rest of the day once dismissed. */
export function TodayPanel() {
  const { cards } = useData();
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const { wallet, actions } = useWallet();
  const today = useToday();
  const { spend } = useSpend();
  const dismissed = wallet.settings.todayDismissed === today;
  const items = useMemo(() => dismissed ? [] : todayItems({ owned, wallet, spend, today, ctx, creditPct: wallet.settings.creditUsagePct, instances: buildInstances(cards, wallet, today) }), [dismissed, owned, wallet, spend, today, ctx, cards]);
  if (dismissed || !items.length) return null;
  return (
    <Section title="Today" description="A few things worth a look right now." data-testid="today-panel"
      action={<Button size="small" onClick={() => actions.setSettings({ todayDismissed: today })} aria-label="Not today: hide this until tomorrow">Not today</Button>}>
      <List disablePadding>
        {items.map(i => {
          const Icon = ICON[i.kind];
          return (
            <ListItem key={i.id} disableGutters divider data-testid={`today-${i.kind}`} sx={{ flexWrap: 'wrap', columnGap: 1 }}>
              <ListItemIcon sx={{ minWidth: 40 }}><Icon /></ListItemIcon>
              <ListItemText primary={i.title} secondary={i.body} slotProps={{ primary: { sx: { fontWeight: 600 } } }} sx={{ flex: '1 1 200px' }} />
              <Button component={RouterLink} to={i.to} size="small">{i.cta}</Button>
            </ListItem>
          );
        })}
      </List>
    </Section>
  );
}
