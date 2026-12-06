import { createHash } from 'node:crypto';

const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

/** Light cleanup used before extractors run: keeps every number, only unifies symbols and whitespace. */
export function cleanText(s: string): string {
  return s
    .replace(/[®™℠©]/g, '')
    .replace(/[   ]/g, ' ')
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim();
}

/**
 * Normalization for change detection: strips things that change without the offer changing
 * (dates, times, copyright years, tracking URLs, session/hash tokens, "updated x ago") and collapses whitespace.
 * The same page rendered on another day must produce the same text (and hash).
 */
export function normalizeText(s: string): string {
  return cleanText(s.replace(/(?:©|\bcopyright\b|\(c\))\s*\d{4}(?:\s*-\s*\d{4})?/gi, ''))
    .replace(/https?:\/\/\S+/gi, (u) => u.replace(/[?#].*$/, ''))
    .replace(/\b\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?\b/g, '')
    .replace(/\b\d{1,2}[/.]\d{1,2}[/.]\d{2,4}\b/g, '')
    .replace(new RegExp(`\\b${MONTH}\\.? \\d{1,2}(?:st|nd|rd|th)?(?:, ?\\d{4})?\\b`, 'gi'), '')
    .replace(new RegExp(`\\b\\d{1,2} ${MONTH}\\.?(?: \\d{4})?\\b`, 'gi'), '')
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?(?: ?[ap]\.?m\.?)?(?: [A-Z]{2,4}T)?\b/gi, '')
    .replace(/\b(?:updated|last updated|as of|published)\b[^.\n]{0,40}?\bago\b/gi, '')
    .replace(/\b(?=[A-Za-z0-9_-]{20,}\b)(?=[A-Za-z_-]*\d)[A-Za-z0-9_-]+\b/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

export const sha = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);

/** Break text into short segments: lines, and long lines into sentences. */
function segments(text: string, maxLine = 300): string[] {
  const out: string[] = [];
  for (const line of text.split('\n')) {
    const l = line.trim();
    if (!l) continue;
    if (l.length <= maxLine) out.push(l);
    else out.push(...l.split(/(?<=[.!?;])\s+/).map((x) => x.trim()).filter(Boolean));
  }
  return out;
}

/**
 * Cut the parts of a page worth watching: every segment that mentions a keyword, plus one segment of context
 * on each side; adjacent picks merge into one window. Deterministic for the same input.
 */
export function keywordWindows(text: string, keywords: string[], opts: { context?: number; maxChars?: number; maxWindows?: number } = {}): string[] {
  const { context = 1, maxChars = 900, maxWindows = 60 } = opts;
  const segs = segments(text);
  const kw = keywords.map((k) => k.toLowerCase());
  const pick = new Array<boolean>(segs.length).fill(false);
  segs.forEach((s, i) => {
    const l = s.toLowerCase();
    if (kw.some((k) => l.includes(k))) for (let j = Math.max(0, i - context); j <= Math.min(segs.length - 1, i + context); j++) pick[j] = true;
  });
  const windows: string[] = [];
  let cur: string[] = [];
  const flush = () => { if (cur.length) { const w = cur.join(' '); windows.push(w.length > maxChars ? w.slice(0, maxChars) + '…' : w); cur = []; } };
  segs.forEach((s, i) => { if (pick[i]) cur.push(s); else flush(); });
  flush();
  return [...new Set(windows)].slice(0, maxWindows);
}

/** Word-level diff of two short texts: `[-removed-]` / `{+added+}` markers, unchanged runs elided in the middle. */
export function wordDiff(a: string, b: string, maxChars = 700): string {
  const x = a.split(/\s+/).filter(Boolean), y = b.split(/\s+/).filter(Boolean);
  const n = x.length, m = y.length;
  if (n * m > 250_000) return truncate(`[-${a}-] {+${b}+}`, maxChars);
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops: { t: ' ' | '-' | '+'; w: string }[] = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && x[i] === y[j]) { ops.push({ t: ' ', w: x[i] }); i++; j++; }
    else if (i < n && (j >= m || dp[i + 1][j] >= dp[i][j + 1])) ops.push({ t: '-', w: x[i++] });
    else ops.push({ t: '+', w: y[j++] });
  }
  const parts: string[] = [];
  for (let k = 0; k < ops.length;) {
    const t = ops[k].t; const run: string[] = [];
    while (k < ops.length && ops[k].t === t) run.push(ops[k++].w);
    if (t === '-') parts.push(`[-${run.join(' ')}-]`);
    else if (t === '+') parts.push(`{+${run.join(' ')}+}`);
    else parts.push(run.length > 12 ? `${run.slice(0, 5).join(' ')} … ${run.slice(-5).join(' ')}` : run.join(' '));
  }
  return truncate(parts.join(' '), maxChars);
}

export const truncate = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
