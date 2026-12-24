import { useMemo } from 'react';
import { Card, CardAction, CardContent, Text } from '../../ui';
import { monthsPlain } from '../../lib/debt/money';
import { simulate } from '../../lib/debt/payoff';
import { toInputs } from '../../lib/debt/summary';
import { useWallet } from '../../lib/useWallet';

/** The one small Home card, shown only when the person has added debts. */
export default function DebtHomeCard() {
  const { wallet } = useWallet();
  const debts = wallet.debts ?? [];
  const plan = useMemo(() => simulate(toInputs(debts), 0, 'avalanche'), [debts]);
  if (!debts.length) return null;
  const text = plan.capped ? 'See how to pay off what you owe' : `Debt-free in ${monthsPlain(plan.months)}`;
  return (
    <Card>
      <CardAction to="/payoff" aria-label={`${text} — see plan`}>
        <CardContent><Text style={{ fontWeight: 600 }}>{text}</Text><Text variant="body2" color="secondary">See plan</Text></CardContent>
      </CardAction>
    </Card>
  );
}
