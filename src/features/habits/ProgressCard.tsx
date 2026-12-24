import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Stack, Text } from '../../ui';
import { Section } from '../../components/common';
import { useData } from '../../lib/data';
import { checkInWords, moneyStepText, nextStep, totalUsed } from '../../lib/habits/habits';
import { readHabits } from '../../lib/habits/store';
import { useToday } from '../../lib/useToday';
import { useWallet } from '../../lib/useWallet';
import { usd } from '../../lib/format';
import { yearUsage } from '../../lib/v5/usage';
import { UsageBar } from '../v5/shared';

/** Home: the year so far, and how close the next milestone is. */
export function ProgressCard() {
  const { cards } = useData();
  const { wallet } = useWallet();
  const today = useToday();
  const [habits] = useState(() => readHabits());
  const next = useMemo(() => nextStep(totalUsed(cards, wallet)), [cards, wallet]);
  if (yearUsage(cards, wallet, today).total <= 0) return null;
  return (
    <Section title="My progress" data-testid="progress-card" action={<RouterLink to="/progress" style={{ marginRight: 8 }}>See more</RouterLink>}>
      <Stack spacing={1}>
        <UsageBar />
        {next && <Text variant="body2" color="secondary">Next milestone: {moneyStepText(next.to)}. {usd(next.left)} to go.</Text>}
        {!habits.off && habits.weeks.length > 0 && <Text variant="body2" color="secondary">Weekly check-in: {checkInWords(habits, today)}</Text>}
      </Stack>
    </Section>
  );
}
