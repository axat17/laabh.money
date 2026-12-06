import type { Card } from '../../src/lib/schema';

export interface FieldChange { path: string; before: unknown; after: unknown; delta?: number }
export interface CardsDiff { added: string[]; removed: string[]; changed: { id: string; fields: FieldChange[] }[] }

function flatten(v: unknown, path: string, out: Map<string, unknown>) {
  if (Array.isArray(v)) {
    const objs = v.every((x) => x && typeof x === 'object' && !Array.isArray(x));
    if (!v.length) out.set(path, []);
    v.forEach((x, i) => {
      const key = objs && v.length ? ((x as any).id ?? (x as any).category ?? (x as any).url ?? (x as any).year ?? i) : i;
      const k = objs ? `${path}.${key}${(x as any).id || (x as any).url ? '' : `#${i}`}` : `${path}[${i}]`;
      flatten(x, k, out);
    });
  } else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) flatten(x, path ? `${path}.${k}` : k, out);
  } else out.set(path, v);
}
const flat = (c: unknown) => { const m = new Map<string, unknown>(); flatten(c, '', m); return m; };

export function diffCard(a: Card, b: Card): FieldChange[] {
  const fa = flat(a), fb = flat(b), res: FieldChange[] = [];
  for (const p of new Set([...fa.keys(), ...fb.keys()])) {
    if (p === 'lastVerified') continue;
    const x = fa.get(p), y = fb.get(p);
    if (JSON.stringify(x) === JSON.stringify(y)) continue;
    res.push({ path: p, before: x, after: y, ...(typeof x === 'number' && typeof y === 'number' ? { delta: +(y - x).toFixed(4) } : {}) });
  }
  return res;
}

export function diffCards(oldCards: Card[], newCards: Card[]): CardsDiff {
  const o = new Map(oldCards.map((c) => [c.id, c])), n = new Map(newCards.map((c) => [c.id, c]));
  const changed: CardsDiff['changed'] = [];
  for (const [id, c] of n) { const p = o.get(id); if (p) { const fields = diffCard(p, c); if (fields.length) changed.push({ id, fields }); } }
  return { added: [...n.keys()].filter((i) => !o.has(i)), removed: [...o.keys()].filter((i) => !n.has(i)), changed };
}

const show = (v: unknown) => (v === undefined ? '_(none)_' : '`' + JSON.stringify(v) + '`');

export function formatReport(d: CardsDiff, extra: { stale?: { id: string; ageDays: number }[]; errors?: string[]; warnings?: string[]; skipped?: string[] } = {}): string {
  const L: string[] = ['# Laabh data update report', ''];
  L.push(`Added: ${d.added.join(', ') || 'none'}  `, `Removed: ${d.removed.join(', ') || 'none'}  `, `Changed cards: ${d.changed.length}`, '');
  for (const c of d.changed) {
    L.push(`## ${c.id}`);
    for (const f of c.fields) L.push(`- \`${f.path}\`: ${show(f.before)} -> ${show(f.after)}${f.delta !== undefined ? ` (${f.delta > 0 ? '+' : ''}${f.delta})` : ''}`);
    L.push('');
  }
  if (extra.skipped?.length) L.push('## Skipped / failed', ...extra.skipped.map((s) => `- ${s}`), '');
  if (extra.errors?.length) L.push('## Validation errors', ...extra.errors.map((s) => `- ${s}`), '');
  if (extra.warnings?.length) L.push('## Validation warnings', ...extra.warnings.map((s) => `- ${s}`), '');
  if (extra.stale?.length) L.push(`## Stale (unverified > 90 days)`, ...extra.stale.map((s) => `- ${s.id}: ${s.ageDays} days`), '');
  L.push('_Human review required: check every changed value against the cited source before merging._');
  return L.join('\n');
}
