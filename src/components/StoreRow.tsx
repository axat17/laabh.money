import { ListIcon, ListText } from '../ui';
import { useData } from '../lib/data';
import { tileFor } from '../lib/plain';
import type { Merchant } from '../lib/schema';
import { categoryIcon } from './icons';

/** A store in a list of matches: its kind's icon, its name, and what kind of store it is. */
export function StoreRow({ m }: { m: Merchant }) {
  const { categoryById } = useData(), Icon = categoryIcon(m.category);
  return <><ListIcon><Icon color="primary" /></ListIcon><ListText primary={m.name} secondary={tileFor(m.category)?.label ?? categoryById(m.category)?.label} bold /></>;
}
