// Tiny, safe Markdown → React renderer for the legal pages (docs/legal/*.md). No HTML passthrough, no dangerouslySetInnerHTML.
// Supports: # headings, paragraphs (line breaks kept), - / * lists, 1. lists, > quotes, --- rules, | tables, **bold**, *italic*, `code`, [links](…), bare https:// links.
import { Fragment, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Link from '@mui/material/Link';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';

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
    else if (t.startsWith('`')) out.push(<Box component="code" key={k} sx={{ bgcolor: 'action.hover', px: 0.5, borderRadius: 0.5 }}>{t.slice(1, -1)}</Box>);
    else if (t.startsWith('[') && t.includes('](')) {
      const [, label, href] = t.match(/^\[([^\]]+)\]\(([^)]+)\)$/)!;
      const to = legalHref(href);
      out.push(to ? <Link key={k} href={to} {...(to.startsWith('https:') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{inline(label, k)}</Link> : <Fragment key={k}>{inline(label, k)}</Fragment>);
    } else if (t.startsWith('https://')) {
      const to = legalHref(t);
      out.push(to ? <Link key={k} href={to} target="_blank" rel="noopener noreferrer">{t}</Link> : t.replace(/^https:\/\//, ''));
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
        out.push(<Typography key={key()} variant={`h${level}` as 'h2'} component={`h${level}` as 'h2'} sx={{ mt: 3, mb: 1 }}>{inline(h[2])}</Typography>);
      }
      i++; continue;
    }
    if (/^-{3,}\s*$/.test(line)) { out.push(<Divider key={key()} component="hr" sx={{ my: 2 }} />); i++; continue; }
    if (line.startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith('|')) {
        const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
        if (!cells.every(c => /^:?-{2,}:?$/.test(c))) rows.push(cells);
        i++;
      }
      const [head, ...body] = rows; const k = key();
      out.push(
        <TableContainer key={k} tabIndex={0} role="region" aria-label="Table (scroll sideways)" sx={{ my: 2 }}>
          <Table size="small"><TableHead><TableRow>{head.map((c, j) => <TableCell key={j} component="th" scope="col" sx={{ fontWeight: 600 }}>{inline(c, `${k}h${j}`)}</TableCell>)}</TableRow></TableHead>
            <TableBody>{body.map((r, ri) => <TableRow key={ri}>{r.map((c, j) => <TableCell key={j}>{inline(c, `${k}r${ri}c${j}`)}</TableCell>)}</TableRow>)}</TableBody></Table>
        </TableContainer>,
      );
      continue;
    }
    if (line.startsWith('>')) {
      const q: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) { q.push(lines[i].replace(/^>\s?/, '')); i++; }
      out.push(<Box component="blockquote" key={key()} sx={{ m: 0, my: 2, pl: 2, borderLeft: 3, borderColor: 'divider' }}>{renderMarkdown(q.join('\n'))}</Box>);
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
      out.push(<Typography key={k} component={L} sx={{ pl: 3, my: 1 }}>{items.map((t, j) => <li key={j}>{inline(t, `${k}-${j}`)}</li>)}</Typography>);
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\||>|-{3,}\s*$)/.test(lines[i]) && !(para.length && (ul.test(lines[i])))) { para.push(lines[i].trim()); i++; }
    const k = key();
    out.push(<Typography key={k} sx={{ my: 1.5, maxWidth: '75ch' }}>{withBreaks(para, k)}</Typography>);
  }
  return out;
}
