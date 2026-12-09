// Terms, Privacy, Disclaimer and Cookies, rendered from docs/legal/*.md (one source of truth; bundled at build time).
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from 'antd';
import terms from '../../docs/legal/TERMS.md?raw';
import privacy from '../../docs/legal/PRIVACY.md?raw';
import disclaimer from '../../docs/legal/DISCLAIMER.md?raw';
import cookies from '../../docs/legal/COOKIES.md?raw';
import { renderMarkdown } from '../lib/markdown';
import { PageHeader } from '../kit/PageHeader';
import { Panel } from '../kit/Panel';

export type LegalDoc = 'terms' | 'privacy' | 'disclaimer' | 'cookies';
const DOCS: Record<LegalDoc, { md: string; title: string; what: string }> = {
  terms: { md: terms, title: 'Terms of use', what: 'The rules for using PerkPilot.' },
  privacy: { md: privacy, title: 'Privacy policy', what: 'In short: your cards stay on your device. An account is optional, and we never sell your data.' },
  disclaimer: { md: disclaimer, title: 'The small print', what: 'PerkPilot is not money advice. Always check with your bank.' },
  cookies: { md: cookies, title: 'Cookies and storage', what: 'We don’t use ad or tracking cookies. Here is what your browser stores.' },
};
const NAV: [LegalDoc, string][] = [['terms', 'Terms'], ['privacy', 'Privacy'], ['disclaimer', 'Small print'], ['cookies', 'Cookies']];

export default function LegalPage({ doc }: { doc: LegalDoc }) {
  const d = DOCS[doc];
  const body = useMemo(() => {
    try { return renderMarkdown(d.md, { skipTitle: true }); } catch { return null; }
  }, [d.md]);
  return (
    <div className="page content-page legal-page">
      <PageHeader title={d.title} what={d.what} />
      <nav aria-label="Legal pages" className="legal-nav">{NAV.map(([k, l]) => <Link key={k} to={`/${k}`} aria-current={k === doc ? 'page' : undefined}>{l}</Link>)}</nav>
      <Panel as="article" padding="lg" className="prose legal">
        {body ?? <Alert type="warning" showIcon title="This page couldn’t be shown right now. Please try again later." />}
      </Panel>
    </div>
  );
}
