import { Box, Button, Card, CardContent, Stack, Text } from '../../ui';
import { CalendarAddIcon } from '../../ui/icons';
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
      <Stack direction="row" spacing={1.5} style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <Box><Text style={{ fontWeight: 600 }}>Remind me every Sunday</Text><Text color="secondary">Adds it to your own calendar. Delete it there any time.</Text></Box>
        <Button variant="outlined" startIcon={<CalendarAddIcon />} onClick={save}>Add to my calendar</Button>
      </Stack>
    </CardContent></Card>
  );
}
