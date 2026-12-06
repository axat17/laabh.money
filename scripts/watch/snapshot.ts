import { keywordWindows, normalizeText, sha, wordDiff } from './text';

export interface Window { hash: string; text: string }
export interface PageSnapshot { pageHash: string; changedOn: string; windows: Window[] }
export interface CardSnapshot { cardId: string; pages: Record<string, PageSnapshot> }
export interface PageChange { url: string; kind: 'new' | 'changed'; removed: string[]; added: string[]; diffs: string[] }

export function snapshotPage(text: string, keywords: string[], today: string): PageSnapshot {
  const windows = keywordWindows(normalizeText(text), keywords).map((t) => ({ hash: sha(t), text: t }));
  return { pageHash: sha(windows.map((w) => w.hash).join(',')), changedOn: today, windows };
}

/** Compare a fresh page snapshot with the stored one. Returns null when nothing watched changed. */
export function comparePage(url: string, prev: PageSnapshot | undefined, cur: PageSnapshot): PageChange | null {
  if (!prev) return { url, kind: 'new', removed: [], added: cur.windows.map((w) => w.text), diffs: [] };
  if (prev.pageHash === cur.pageHash) return null;
  const was = new Set(prev.windows.map((w) => w.hash)), now = new Set(cur.windows.map((w) => w.hash));
  const removed = prev.windows.filter((w) => !now.has(w.hash)).map((w) => w.text);
  const added = cur.windows.filter((w) => !was.has(w.hash)).map((w) => w.text);
  if (!removed.length && !added.length) return null; // same windows, only order changed
  const diffs: string[] = [];
  for (let i = 0; i < Math.max(removed.length, added.length); i++) diffs.push(wordDiff(removed[i] ?? '', added[i] ?? ''));
  return { url, kind: 'changed', removed, added, diffs };
}

/** Merge fresh page snapshots into the stored card snapshot. Pages that failed to fetch keep their old snapshot. */
export function mergeSnapshot(cardId: string, prev: CardSnapshot | undefined, fresh: Record<string, PageSnapshot>, urls: string[]): CardSnapshot {
  const pages: Record<string, PageSnapshot> = {};
  for (const u of urls) {
    const f = fresh[u], p = prev?.pages[u];
    if (f && p && f.pageHash === p.pageHash) pages[u] = p;        // unchanged: keep old changedOn (no daily churn)
    else if (f) pages[u] = f;
    else if (p) pages[u] = p;
  }
  return { cardId, pages };
}
