// Tiny, safe Markdown → React renderer for the legal pages (docs/legal/*.md). No HTML passthrough, no dangerouslySetInnerHTML.
// Supports: # headings, paragraphs (line breaks kept), - / * lists, 1. lists, > quotes, --- rules, | tables, **bold**, *italic*, `code`, [links](…), bare https:// links.
import { Fragment, type ReactNode } from 'react';

/** Where a link in a legal doc should go. Other docs map to in-app routes; GitHub is never linked (the repo is private). */
export function legalHref(href: string): string | null {
  const doc = href.match(/^(?:\.\/)?([A-Z-]+)\.md(#.*)?$/);
  if (doc) return { PRIVACY: '#/privacy', TERMS: '#/terms', DISCLAIMER: '#/disclaimer', COOKIES: '#/cookies' }[doc[1]] ?? null;
  if (/^mailto:/i.test(href)) return href;
  if (!/^https:\/\//i.test(href)) return null;
  if (/^https:\/\/(www\.)?github\.com\//i.test(href)) return null;
  return href;
}

const INLINE = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|https:\/\/[^\s)<>]+[^\s)<>.,;:]|\[[A-Z][A-Z .-]+\])/g;
export function inline(text: string, key = ''): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0, i = 0;
  for (const m of text.matchAll(INLINE)) {
    const t = m[0], at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const k = `${key}-${i++}`;
    if (t.startsWith('**')) out.push(<strong key={k}>{inline(t.slice(2, -2), k)}</strong>);
    else if (t.startsWith('`')) out.push(<code key={k}>{t.slice(1, -1)}</code>);
    else if (t.startsWith('[') && t.includes('](')) {
      const [, label, href] = t.match(/^\[([^\]]+)\]\(([^)]+)\)$/)!;
      const to = legalHref(href);
      out.push(to ? <a key={k} href={to} {...(to.startsWith('https:') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{inline(label, k)}</a> : <Fragment key={k}>{inline(label, k)}</Fragment>);
    } else if (t.startsWith('https://')) {
      const to = legalHref(t);
      out.push(to ? <a key={k} href={to} target="_blank" rel="noopener noreferrer">{t}</a> : t.replace(/^https:\/\//, ''));
    } else if (t.startsWith('[')) out.push(<mark key={k} className="pp-placeholder" title="To be filled in">{t}</mark>);
    else out.push(<em key={k}>{inline(t.slice(1, -1), k)}</em>);
    last = at + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const withBreaks = (lines: string[], key: string) => lines.flatMap((l, i) => (i ? [<br key={`${key}-br${i}`} />, ...inline(l, `${key}-${i}`)] : inline(l, `${key}-${i}`)));

/** Renders a Markdown string. `skipTitle` drops the first # heading (the page header shows it). */
export function renderMarkdown(md: string, { skipTitle = false } = {}): ReactNode[] {
  const lines = md.replace(/\r/g, '').split('\n');
  const out: ReactNode[] = [];
  let i = 0, n = 0;
  const key = () => `b${n++}`;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      if (!(skipTitle && h[1].length === 1 && !out.length)) {
        const level = Math.min(4, h[1].length + 1) as 2 | 3 | 4;
        const H = `h${level}` as const;
        out.push(<H key={key()}>{inline(h[2])}</H>);
      }
      i++; continue;
    }
    if (/^-{3,}\s*$/.test(line)) { out.push(<hr key={key()} />); i++; continue; }
    if (line.startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith('|')) {
        const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
        if (!cells.every(c => /^:?-{2,}:?$/.test(c))) rows.push(cells);
        i++;
      }
      const [head, ...body] = rows; const k = key();
      out.push(
        <div key={k} className="tablewrap" tabIndex={0} role="region" aria-label="Table (scroll sideways)">
          <table className="ui-table"><thead><tr>{head.map((c, j) => <th key={j} scope="col">{inline(c, `${k}h${j}`)}</th>)}</tr></thead>
            <tbody>{body.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j}>{inline(c, `${k}r${ri}c${j}`)}</td>)}</tr>)}</tbody></table>
        </div>,
      );
      continue;
    }
    if (line.startsWith('>')) {
      const q: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) { q.push(lines[i].replace(/^>\s?/, '')); i++; }
      out.push(<blockquote key={key()}>{renderMarkdown(q.join('\n'))}</blockquote>);
      continue;
    }
    const ul = /^\s*[-*]\s+/, ol = /^\s*\d+\.\s+/;
    if (ul.test(line) || (ol.test(line) && !/^\d+\.\d/.test(line))) {
      const ordered = ol.test(line), re = ordered ? ol : ul, items: string[] = [];
      while (i < lines.length && re.test(lines[i])) {
        let item = lines[i].replace(re, ''); i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !re.test(lines[i])) { item += ' ' + lines[i].trim(); i++; }
        items.push(item);
      }
      const k = key(), L = ordered ? 'ol' : 'ul';
      out.push(<L key={k}>{items.map((t, j) => <li key={j}>{inline(t, `${k}-${j}`)}</li>)}</L>);
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\||>|-{3,}\s*$)/.test(lines[i]) && !(para.length && (ul.test(lines[i])))) { para.push(lines[i].trim()); i++; }
    const k = key();
    out.push(<p key={k}>{withBreaks(para, k)}</p>);
  }
  return out;
}
