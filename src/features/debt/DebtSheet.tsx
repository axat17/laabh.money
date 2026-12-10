// Add / edit one debt in a bottom sheet (phone) or side sheet (desktop). Only the 4 things that matter first; the rest is behind "More details".
import { useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Details } from '../../components/common';
import { useData } from '../../lib/data';
import { shortName } from '../../lib/plain';
import { monthlyRate, money, round2 } from '../../lib/debt/money';
import { DEBT_TYPES, DEBT_TYPE_LABEL, DebtSchema, newDebtId, type Debt, type DebtType } from '../../lib/debt/types';
import { useWallet } from '../../lib/useWallet';
import { NumField, WhatsThis, useIsPhone } from './shared';

const NAMES: Record<DebtType, string[]> = {
  card: [], car: ['Car loan', 'Truck loan'], home: ['Mortgage', 'Home equity loan'], student: ['Student loan', 'Federal student loan'], personal: ['Personal loan'], other: ['Medical bill', 'Family loan', 'Store financing'],
};
interface Draft { name: string; type: DebtType; balance: number | null; aprPct: number | null; minPayment: number | null; limit: number | null; dueDay: number | null; remind: boolean; originalAmount: number | null; termMonths: number | null; walletCardId?: string }
const blank = (): Draft => ({ name: '', type: 'card', balance: null, aprPct: null, minPayment: null, limit: null, dueDay: null, remind: false, originalAmount: null, termMonths: null });
const fromDebt = (d: Debt): Draft => ({ name: d.name, type: d.type, balance: d.balance, aprPct: d.aprPct, minPayment: d.minPayment, limit: d.limit ?? null, dueDay: d.dueDay ?? null, remind: !!d.remind, originalAmount: d.originalAmount ?? null, termMonths: d.termMonths ?? null, walletCardId: d.walletCardId });

/** Pure: a draft becomes a Debt (or says what is missing). Exported for tests. */
export function draftToDebt(d: Draft, id: string): { ok: true; debt: Debt } | { ok: false; errors: Partial<Record<'name' | 'balance' | 'aprPct' | 'minPayment', string>> } {
  const errors: Partial<Record<'name' | 'balance' | 'aprPct' | 'minPayment', string>> = {};
  if (!d.name.trim()) errors.name = 'Give it a name, like “Visa” or “Car loan”.';
  if (d.balance == null || d.balance < 0) errors.balance = 'Enter what you owe. Use 0 if it is paid off.';
  if (d.aprPct == null || d.aprPct < 0 || d.aprPct > 100) errors.aprPct = 'Enter the yearly rate, from 0 to 100. Use 0 if there is no interest.';
  if (d.minPayment == null || d.minPayment < 0) errors.minPayment = 'Enter the smallest payment you must make each month.';
  if (Object.keys(errors).length) return { ok: false, errors };
  const card = d.type === 'card';
  const loan = d.type !== 'card';
  const parsed = DebtSchema.safeParse({
    id, name: d.name.trim(), type: d.type, balance: d.balance, aprPct: d.aprPct, minPayment: d.minPayment,
    ...(card && d.limit ? { limit: d.limit } : {}), ...(d.dueDay ? { dueDay: d.dueDay } : {}), ...(d.remind && d.dueDay ? { remind: true } : {}),
    ...(loan && d.originalAmount ? { originalAmount: d.originalAmount } : {}), ...(loan && d.termMonths ? { termMonths: d.termMonths } : {}), ...(d.walletCardId && card ? { walletCardId: d.walletCardId } : {}),
  });
  return parsed.success ? { ok: true, debt: parsed.data } : { ok: false, errors: { balance: 'One of the numbers is too big or not valid.' } };
}

export function DebtSheet({ open, debt, onClose, onSave, onRemindOn }: { open: boolean; debt: Debt | null; onClose: () => void; onSave: (d: Debt) => void; onRemindOn?: () => void }) {
  const phone = useIsPhone();
  const { cardById } = useData();
  const { wallet } = useWallet();
  const [d, setD] = useState<Draft>(blank());
  const [tried, setTried] = useState(false);
  useEffect(() => { if (open) { setD(debt ? fromDebt(debt) : blank()); setTried(false); } }, [open, debt]);
  const set = (p: Partial<Draft>) => setD(x => ({ ...x, ...p }));
  const res = draftToDebt(d, debt?.id ?? 'x');
  const errs = !res.ok && tried ? res.errors : {};
  const options = useMemo(() => {
    const mine = d.type === 'card' ? wallet.cardIds.map(id => cardById(id)).filter((c): c is NonNullable<typeof c> => !!c).map(c => ({ value: shortName(c), label: shortName(c), id: c.id })) : [];
    const generic = d.type === 'card' ? [{ value: 'Store card', label: 'Store card', id: '' }, { value: 'Other credit card', label: 'Other credit card', id: '' }] : NAMES[d.type].map(n => ({ value: n, label: n, id: '' }));
    return [...mine, ...generic];
  }, [d.type, wallet.cardIds, cardById]);
  const interest = d.balance != null && d.aprPct != null ? round2(d.balance * monthlyRate(d.aprPct)) : 0;
  const short = d.minPayment != null && d.balance != null && d.aprPct != null && d.balance > 0 && d.aprPct > 0 && d.minPayment <= interest;
  const submit = () => { setTried(true); if (res.ok) { onSave({ ...res.debt, id: debt?.id ?? newDebtId() }); if (res.debt.remind) onRemindOn?.(); } };

  const Err = ({ m }: { m?: string }) => (m ? <Typography color="error" role="alert" variant="body2">{m}</Typography> : null);
  return (
    <Dialog open={open} onClose={onClose} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby="debt-sheet-title">
      <DialogTitle id="debt-sheet-title">{debt ? 'Edit this debt' : 'Add what you owe'}</DialogTitle>
      <DialogContent>
        <form id="debt-form" onSubmit={e => { e.preventDefault(); submit(); }} noValidate aria-label={debt ? 'Edit debt' : 'Add a debt'}>
          <Stack spacing={3} sx={{ pt: 1 }}>
            <TextField select id="debt-type" label="What kind is it?" value={d.type} slotProps={{ select: { native: true } }}
              onChange={e => { const t = e.target.value as DebtType; set({ type: t, ...(t !== 'card' ? { limit: null, walletCardId: undefined } : {}) }); }}>
              {DEBT_TYPES.map(t => <option key={t} value={t}>{DEBT_TYPE_LABEL[t]}</option>)}
            </TextField>
            <Stack spacing={0.5}>
              <Autocomplete freeSolo openOnFocus options={options.map(o => o.value)} inputValue={d.name}
                onInputChange={(_, v, reason) => { if (reason === 'input' || reason === 'clear') set({ name: v, walletCardId: undefined }); else if (reason === 'reset' && v) set({ name: v, walletCardId: options.find(o => o.value === v)?.id || undefined }); }}
                filterOptions={o => o.filter(x => !d.name || x.toLowerCase().includes(d.name.toLowerCase()))}
                renderInput={params => <TextField {...params} id="debt-name" label="Name" error={!!errs.name} placeholder={d.type === 'card' ? 'Pick one of your cards or type a name' : 'Type a name'} />} />
              <Err m={errs.name} />
            </Stack>
            <Stack spacing={0.5}><NumField id="debt-balance" label="How much you owe" prefix="$" value={d.balance} onChange={v => set({ balance: v })} /><Err m={errs.balance} /></Stack>
            <Stack spacing={0.5}><NumField id="debt-apr" label="Yearly interest rate" suffix="%" step={0.25} max={100} value={d.aprPct} onChange={v => set({ aprPct: v })} help={<WhatsThis slug="apr-vs-interest-rate" />} hint="It is on your statement, called APR." /><Err m={errs.aprPct} /></Stack>
            <Stack spacing={0.5}><NumField id="debt-min" label="Smallest monthly payment" prefix="$" value={d.minPayment} onChange={v => set({ minPayment: v })} help={d.type === 'card' ? <WhatsThis slug="minimum-payment-trap" /> : undefined} /><Err m={errs.minPayment} /></Stack>
            {short && <Alert severity="warning" role="status">{`That payment doesn’t cover the interest (${money(interest, true)} a month). The balance would grow. You need more than ${money(interest, true)} to make progress.`}</Alert>}
            <Details title="More details (you can skip these)">
              <Stack spacing={3}>
                {d.type === 'card' && <NumField id="debt-limit" label="Credit limit" prefix="$" value={d.limit} onChange={v => set({ limit: v })} hint="Shows how full the card is." help={<WhatsThis slug="credit-utilization" />} />}
                <NumField id="debt-due" label="Payment due on day of the month" suffix="(1 to 28)" min={1} max={28} value={d.dueDay} onChange={v => set({ dueDay: v == null ? null : Math.round(v) })} />
                <FormControlLabel control={<Switch id="debt-remind" checked={d.remind && !!d.dueDay} disabled={!d.dueDay} onChange={(_, v) => set({ remind: v })} />} label="Remind me 2 days before" slotProps={{ typography: { component: 'span' } }} />
                {d.type !== 'card' && <>
                  <NumField id="debt-orig" label="Amount you first borrowed" prefix="$" value={d.originalAmount} onChange={v => set({ originalAmount: v })} />
                  <NumField id="debt-term" label="Length of the loan" suffix="months" max={1200} value={d.termMonths} onChange={v => set({ termMonths: v == null ? null : Math.round(v) })} />
                </>}
              </Stack>
            </Details>
          </Stack>
        </form>
      </DialogContent>
      <DialogActions sx={{ p: 2, gap: 1 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={submit}>{debt ? 'Save' : 'Add'}</Button>
      </DialogActions>
    </Dialog>
  );
}
