// Terms, Privacy, Disclaimer and Cookies, rendered from docs/legal/*.md (one source of truth; bundled at build time).
import { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import terms from '../../docs/legal/TERMS.md?raw';
import privacy from '../../docs/legal/PRIVACY.md?raw';
import disclaimer from '../../docs/legal/DISCLAIMER.md?raw';
import cookies from '../../docs/legal/COOKIES.md?raw';
import { renderMarkdown } from '../lib/markdown';
import { Page, PageHeader } from '../components/common';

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
    <Page narrow>
      <PageHeader title={d.title} what={d.what} />
      <Stack component="nav" aria-label="Legal pages" direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
        {NAV.map(([k, l]) => <Link key={k} component={RouterLink} to={`/${k}`} aria-current={k === doc ? 'page' : undefined} sx={{ fontWeight: k === doc ? 700 : 400 }}>{l}</Link>)}
      </Stack>
      <Card component="article" className="legal"><CardContent>{body ?? <Alert severity="warning">This page couldn’t be shown right now. Please try again later.</Alert>}</CardContent></Card>
    </Page>
  );
}
