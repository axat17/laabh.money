import { useMemo, useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import LinearProgress from '@mui/material/LinearProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CheckIcon from '@mui/icons-material/CheckCircleOutlined';
import { LinkButton, Section } from '../../components/common';
import { benefitIcon } from '../../components/icons';
import type { BenefitInstance } from '../../lib/benefits';
import { diffDays, prettyDate } from '../../lib/dates';
import { checkedIn, checkInQueue } from '../../lib/habits/habits';
import { readHabits } from '../../lib/habits/store';
import { endsIn, endsThisMonth, money100, moneyTitle, shortName, upcomingDeadlines } from '../../lib/plain';
import { useTick } from './useTick';

const SHOW = 3;

/** Home's one to-do card: how much free money ends this month, the next few to use (tick them right here), and the weekly check-in. */
export function ThisWeek({ inst, today }: { inst: BenefitInstance[]; today: string }) {
  const tick = useTick();
  const [habits] = useState(() => readHabits());
  // Same definition and number as the first group on Free money ("Use before Dec 31 · ends this month").
  const m = endsThisMonth(inst, today);
  const open = useMemo(() => upcomingDeadlines(inst, today, Infinity), [inst, today]);
  const ask = checkInQueue(inst, today).length;
  const done = checkedIn(habits, today);
  const hasFree = inst.some(i => i.benefit.valueUsd > 0);
  let headline: ReactNode, sub: ReactNode;
  if (!hasFree) { headline = 'Your cards don’t give any free money — that’s OK'; sub = 'Search a store above to get the most back when you shop.'; }
  else if (m.total === 0) { headline = 'No free money ends this month'; sub = open.length ? 'Here’s what comes next.' : 'All your free money is used for now. Nice!'; }
  else if (m.left === 0) { headline = `You used all ${money100(m.total)} that ends this month. Nice!`; sub = 'More free money comes back soon.'; }
  else { headline = <><Box component="span" data-testid="home-ends-this-month" sx={{ color: 'success.main' }}>{money100(m.left)}</Box> of free money ends this month</>; sub = `Use it before ${prettyDate(m.end, false)}. Tick it off when you do.`; }
  return (
    <Section role="region" aria-label="To do" data-testid="this-week">
      <Stack spacing={1.5} sx={{ pt: 1 }}>
        <Box data-testid="month-money">
          <Typography variant="h2" component="h2">{headline}</Typography>
          <Typography color="text.secondary">{sub}</Typography>
        </Box>
        {m.used > 0 && <LinearProgress variant="determinate" value={Math.round((m.used / m.total) * 100)} color="success" aria-label="Free money that ends this month, used" aria-valuetext={`${money100(m.used)} of ${money100(m.total)} used`} />}
        {open.length > 0 && (
          <List disablePadding aria-label="Use these next">
            {open.slice(0, SHOW).map(i => {
              const days = diffDays(today, i.endDate!), Icon = benefitIcon(i.benefit.name), title = moneyTitle(i.benefit);
              return (
                <ListItem key={i.usedKey!} disableGutters divider sx={{ gap: 1 }}>
                  <ListItemIcon sx={{ minWidth: 32, color: days <= 7 ? 'warning.main' : undefined }}><Icon /></ListItemIcon>
                  <ListItemText primary={title} secondary={`${shortName(i.card)}, ${endsIn(days)}`} slotProps={{ primary: { sx: { fontWeight: 600 } } }} />
                  <Button size="small" onClick={() => tick(i)} aria-label={`I used it: ${title} from ${shortName(i.card)}`} sx={{ flexShrink: 0, minHeight: 44 }}>I used it</Button>
                </ListItem>
              );
            })}
          </List>
        )}
        {hasFree && (
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            {!habits.off && !done && ask > 0 && <LinkButton to="/check-in" variant="outlined">Start my 1-minute check-in</LinkButton>}
            {!habits.off && done && <Chip icon={<CheckIcon />} color="success" variant="outlined" label="Checked in this week" data-testid="checked-in" />}
            <LinkButton to="/free-money" variant="text">{open.length > SHOW ? `See all ${open.length}` : 'See my free money'}</LinkButton>
          </Stack>
        )}
      </Stack>
    </Section>
  );
}
