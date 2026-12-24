// Set up (or change) the monthly budget: one amount per category. The total is just the sum.
import { useState } from 'react';
import { Button, IconButton, Stack, Text, TextField } from '../../ui';
import { AddIcon, CloseIcon } from '../../ui/icons';
import { Page, PageHeader, Section } from '../../components/common';
import { centsToText, parseCents } from '../../lib/budget/calc';
import { MAX_CATEGORIES, STARTERS, newId, type BudgetCategory, type BudgetState } from '../../lib/budget/types';
import { usd } from '../../lib/format';

interface Row { id: string; name: string; amount: string; cat?: BudgetCategory['cat'] }
const fromState = (s: BudgetState): Row[] => s.categories.length
  ? s.categories.map(c => ({ id: c.id, name: c.name, amount: centsToText(c.budgetCents), cat: c.cat }))
  : STARTERS.map(c => ({ id: newId(), name: c.name, amount: String(c.dollars), cat: c.cat }));

export function BudgetSetup({ state, onSave, onCancel }: { state: BudgetState; onSave: (next: BudgetState) => void; onCancel?: () => void }) {
  const [rows, setRows] = useState<Row[]>(() => fromState(state));
  const [tried, setTried] = useState(false);
  const set = (id: string, p: Partial<Row>) => setRows(r => r.map(x => (x.id === id ? { ...x, ...p } : x)));
  const cents = (r: Row) => (r.amount.trim() === '' ? 0 : parseCents(r.amount, true));
  const bad = (r: Row) => cents(r) == null;
  const nameBad = (r: Row) => !r.name.trim();
  const total = rows.reduce((s, r) => s + (cents(r) ?? 0), 0);
  const save = (ev: React.FormEvent) => {
    ev.preventDefault(); setTried(true);
    if (!rows.length || rows.some(r => bad(r) || nameBad(r))) return;
    const categories: BudgetCategory[] = rows.map(r => ({ id: r.id, name: r.name.trim(), budgetCents: cents(r)!, ...(r.cat ? { cat: r.cat } : {}) }));
    const ids = new Set(categories.map(c => c.id));
    const fallback = (categories.find(c => c.cat === 'other') ?? categories[categories.length - 1]).id;
    onSave({ v: 1, categories, entries: state.entries.map(e => (ids.has(e.categoryId) ? e : { ...e, categoryId: fallback })) });
  };
  return (
    <Page narrow>
      <PageHeader title="Set up budget" what="Pick how much you want to spend on each thing every month. Change the names, add your own, or remove what you don’t need." />
      <form onSubmit={save} noValidate>
        <Stack spacing={3}>
          <Section aria-label="Your categories">
            <Stack spacing={2}>
              {rows.map(r => (
                <Stack key={r.id} direction="row" spacing={1} style={{ alignItems: 'flex-start' }}>
                  <TextField label="Name" value={r.name} onChange={e => set(r.id, { name: e.target.value })} error={tried && nameBad(r)} helperText={tried && nameBad(r) ? 'Give it a name.' : undefined} style={{ flex: 1, minWidth: 0 }} maxLength={40} />
                  <TextField label="Per month" value={r.amount} onChange={e => set(r.id, { amount: e.target.value })} error={bad(r)} helperText={bad(r) ? 'Numbers only.' : undefined}
                    style={{ width: 136, flexShrink: 0 }} autoComplete="off" inputMode={'decimal'} aria-label={`${r.name || 'Category'} each month`} start="$" />
                  <IconButton aria-label={`Remove ${r.name || 'category'}`} disabled={rows.length <= 1} onClick={() => setRows(x => x.filter(y => y.id !== r.id))} style={{ width: 48, height: 48, marginTop: 4 }}><CloseIcon /></IconButton>
                </Stack>
              ))}
              <Button startIcon={<AddIcon />} disabled={rows.length >= MAX_CATEGORIES} onClick={() => setRows(r => [...r, { id: newId(), name: '', amount: '' }])} style={{ alignSelf: 'flex-start' }}>Add a category</Button>
            </Stack>
          </Section>
          <Section aria-label="Total">
            <Text color="secondary">Add up my categories</Text>
            <Text variant="h2" component="p" data-testid="budget-setup-total" aria-live="polite">{usd(total / 100, total % 100 ? 2 : 0)} a month</Text>
          </Section>
          <Stack direction="row" spacing={2}>
            <Button type="submit" variant="contained" size="large">Save budget</Button>
            {onCancel && <Button size="large" onClick={onCancel}>Cancel</Button>}
          </Stack>
        </Stack>
      </form>
    </Page>
  );
}
