import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import CalendarAddIcon from '@mui/icons-material/EventAvailable';
import { downloadText } from '../../lib/format';
import { weeklyReminder } from '../../lib/habits/habits';
import { buildIcs } from '../../lib/ics';
import { useToday } from '../../lib/useToday';

/** Puts a repeating "1-minute check-in" in the person's own calendar. Nothing is sent anywhere. */
export function WeeklyReminderButton() {
  const today = useToday();
  const save = () => downloadText('perkpilot-weekly.ics', buildIcs([weeklyReminder(today)], { leadDays: [0], now: new Date(), calName: 'PerkPilot check-in' }), 'text/calendar');
  return (
    <Card><CardContent>
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <Box><Typography sx={{ fontWeight: 600 }}>Remind me every Sunday</Typography><Typography color="text.secondary">Adds it to your own calendar. Delete it there any time.</Typography></Box>
        <Button variant="outlined" startIcon={<CalendarAddIcon />} onClick={save}>Add to my calendar</Button>
      </Stack>
    </CardContent></Card>
  );
}
