// A calculator is a list of questions and a function. One screen (CalcPage) draws them all.
export type FieldKind = 'money' | 'pct' | 'years' | 'months' | 'num' | 'choice';
export interface Field { id: string; label: string; kind: FieldKind; def: number | string | null; hint?: string; options?: [value: string, label: string][]; max?: number; more?: boolean; when?: (v: Vals) => boolean }
export type Vals = Record<string, number | string | null>;
export interface Out {
  label: string; value: string; sub?: string;
  facts: [label: string, value: string][];
  /** Shown instead of a wrong or impossible answer. */
  warn?: string;
  /** Where the money goes (a donut). */
  split?: { label: string; value: number }[];
  /** Balance over the years, first value = today. */
  lines?: { every: 'year' | 'month'; series: { name: string; values: number[] }[] };
  notes?: string[];
}
export interface CalcDef { id: string; group: GroupId; title: string; what: string; words?: string; fields: Field[]; run: (n: (id: string) => number, s: (id: string) => string) => Out }
export type GroupId = 'home' | 'loans' | 'car' | 'save' | 'retire' | 'pay' | 'daily';
export const CALC_GROUPS: [GroupId, string][] = [['home', 'Home'], ['loans', 'Loans & debt'], ['car', 'Car'], ['save', 'Saving & growing money'], ['retire', 'Retirement'], ['pay', 'Pay & taxes'], ['daily', 'Everyday']];
