import { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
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
      <CardActionArea component={RouterLink} to="/payoff" aria-label={`${text} — see plan`}>
        <CardContent><Typography sx={{ fontWeight: 600 }}>{text}</Typography><Typography variant="body2" color="text.secondary">See plan</Typography></CardContent>
      </CardActionArea>
    </Card>
  );
}
