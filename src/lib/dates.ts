// Date helpers on 'YYYY-MM-DD' strings. All UTC-safe; no timezone surprises.
export type YMD = string;
const pad = (n: number, w = 2) => String(n).padStart(w, '0');
export const fmt = (y: number, m: number, d: number): YMD => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
export const parseYMD = (s: YMD): [number, number, number] => {
  const [y, m, d] = s.split('-').map(Number);
  return [y, m, d];
};
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const isLeap = (y: number) => daysInMonth(y, 2) === 29;
export function isValidYMD(s: unknown): s is YMD {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = parseYMD(s);
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}
/** Add months, clamping the day to the target month's length (Feb 29 + 12m = Feb 28). */
export function addMonths(s: YMD, n: number): YMD {
  const [y, m, d] = parseYMD(s);
  const t = y * 12 + (m - 1) + n;
  const ny = Math.floor(t / 12);
  const nm = (t % 12 + 12) % 12 + 1;
  return fmt(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}
const toMs = (s: YMD) => { const [y, m, d] = parseYMD(s); return Date.UTC(y, m - 1, d); };
export function addDays(s: YMD, n: number): YMD {
  const dt = new Date(toMs(s) + n * 86400000);
  return fmt(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}
export const diffDays = (a: YMD, b: YMD) => Math.round((toMs(b) - toMs(a)) / 86400000); // b - a
/** Local calendar date of a Date as YYYY-MM-DD. */
export const toYMD = (d: Date): YMD => fmt(d.getFullYear(), d.getMonth() + 1, d.getDate());
export const quarterOf = (s: YMD) => { const [y, m] = parseYMD(s); return { year: y, quarter: Math.floor((m - 1) / 3) + 1 }; };
export const nextQuarter = (q: { year: number; quarter: number }) => q.quarter === 4 ? { year: q.year + 1, quarter: 1 } : { year: q.year, quarter: q.quarter + 1 };
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export function prettyDate(s: YMD, withYear = true): string {
  const [y, m, d] = parseYMD(s);
  return `${MONTHS[m - 1]} ${d}${withYear ? `, ${y}` : ''}`;
}
export const monthName = (m: number) => MONTHS[m - 1];
