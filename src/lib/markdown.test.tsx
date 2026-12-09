import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { legalHref, renderMarkdown } from './markdown';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const html = (md: string) => render(<div>{renderMarkdown(md, { skipTitle: true })}</div>).container;

describe('markdown for legal pages', () => {
  it('renders headings, lists, tables, bold and links', () => {
    const c = html('# Title\n\n## 1. Hello\n\nSome **bold** and [Privacy](PRIVACY.md).\nNext line.\n\n- one\n- two\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n---\n> - quoted');
    expect(c.querySelector('h2')).toBeNull(); // the # title is skipped (page header shows it)
    expect(c.querySelector('h3')?.textContent).toBe('1. Hello');
    expect(c.querySelector('strong')?.textContent).toBe('bold');
    expect(c.querySelector('a')?.getAttribute('href')).toBe('#/privacy');
    expect(c.querySelector('p br')).not.toBeNull();
    expect(c.querySelectorAll('ul li').length).toBe(3);
    expect(c.querySelector('td')?.textContent).toBe('1');
    expect(c.querySelector('blockquote')).not.toBeNull();
  });
  it('never links to GitHub and keeps placeholders visible', () => {
    expect(legalHref('https://github.com/x/y/issues')).toBeNull();
    expect(legalHref('javascript:alert(1)')).toBeNull();
    expect(legalHref('https://supabase.com/privacy')).toBe('https://supabase.com/privacy');
    const c = html('See https://github.com/x/y and [STATE].');
    expect(c.querySelector('a')).toBeNull();
    expect(c.querySelector('mark')?.textContent).toBe('[STATE]');
  });
  it('every legal doc renders without throwing', () => {
    const dir = join(__dirname, '../../docs/legal');
    for (const f of readdirSync(dir).filter(f => f.endsWith('.md'))) expect(renderMarkdown(readFileSync(join(dir, f), 'utf8')).length).toBeGreaterThan(3);
  });
});
