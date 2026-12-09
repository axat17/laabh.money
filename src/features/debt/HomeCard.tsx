import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Card, Flex, Typography } from '../../components/kit';
import { ChevronRight } from 'lucide-react';
import { monthsPlain } from '../../lib/debt/money';
import { simulate } from '../../lib/debt/payoff';
import { toInputs } from '../../lib/debt/summary';
import { useWallet } from '../../lib/useWallet';
import './debt.css';

/** The one small Home card, shown only when the person has added debts. */
export default function DebtHomeCard() {
  const { wallet } = useWallet();
  const debts = wallet.debts ?? [];
  const plan = useMemo(() => simulate(toInputs(debts), 0, 'avalanche'), [debts]);
  if (!debts.length) return null;
  const text = plan.capped ? 'See how to pay off what you owe' : `Debt-free in ${monthsPlain(plan.months)}`;
  return (
    <Card size="small" className="debt-card" styles={{ body: { padding: 16 } }}>
      <Link to="/payoff" aria-label={`${text} — see plan`}>
        <Flex justify="space-between" align="center" gap={16}>
          <Flex vertical><Typography.Text strong className="debt-label">{text}</Typography.Text><Typography.Text type="secondary">See plan</Typography.Text></Flex>
          <ChevronRight size={16} aria-hidden="true" />
        </Flex>
      </Link>
    </Card>
  );
}
