import { useMemo, useState } from 'react';
import { Link as RouterLink, Navigate, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import learn from '../../data/learn.json';
import { LinkButton, Page, PageHeader, Section } from '../../components/common';
import { widgetOut } from '../../lib/debt/learnMath';
import type { WidgetId } from '../../lib/debt/learnTypes';
import { prettyLong } from '../../lib/applications/calc';
import { DISCLAIMER } from '../../lib/debt/learnSchema';

type Topic = typeof learn[number];
const fmtVal = (v: number, unit: string) => (unit === '$' ? `$${v.toLocaleString('en-US')}` : unit === '%' ? `${v}%` : unit ? `${v} ${unit}` : String(v));

/** One tiny example the reader can change. */
function Live({ topic }: { topic: Topic }) {
  const widget = topic.widget!;
  const [vals, setVals] = useState<Record<string, number>>(() => Object.fromEntries(widget.inputs.map(i => [i.id, i.value])));
  const out = useMemo(() => widgetOut(widget.id as WidgetId, vals), [topic, vals]);
  return (
    <Section aria-label="Try it">
      <Stack spacing={3}>
        <Typography color="text.secondary">Try it. Move the sliders.</Typography>
        {widget.inputs.map(i => (
          <Stack spacing={0.5} key={i.id}>
            <Stack direction="row" sx={{ justifyContent: 'space-between' }}><Typography id={`l-${i.id}`}>{i.label}</Typography><Typography sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{fmtVal(vals[i.id], i.unit)}</Typography></Stack>
            <Slider min={i.min} max={i.max} step={i.step} value={vals[i.id]} onChange={(_, v) => setVals(s => ({ ...s, [i.id]: v as number }))} aria-labelledby={`l-${i.id}`} />
          </Stack>
        ))}
        <Box aria-live="polite" aria-atomic="true" sx={{ bgcolor: 'action.hover', borderRadius: 1, p: 3 }}>
          <Typography variant="h3" component="p">{out.headline}</Typography>
          {out.lines.map(l => <Typography key={l} sx={{ mt: 1 }}>{l}</Typography>)}
        </Box>
      </Stack>
    </Section>
  );
}

function TopicList({ topics }: { topics: Topic[] }) {
  return (
    <List disablePadding>
      {topics.map(t => (
        <ListItem key={t.slug} disablePadding><ListItemButton component={RouterLink} to={`/learn/${t.slug}`} divider>
          <ListItemText primary={t.title} secondary={t.summary} slotProps={{ primary: { sx: { fontWeight: 600 } } }} />
          <ChevronRightIcon aria-hidden="true" color="action" />
        </ListItemButton></ListItem>
      ))}
    </List>
  );
}

export default function LearnPage() {
  const { slug } = useParams();
  const topic = slug ? learn.find(t => t.slug === slug) : undefined;
  if (slug && !topic) return <Navigate to="/learn" replace />; // unknown topic: back to the list
  if (!topic) return (
    <Page narrow>
      <PageHeader title="Learn" what="Short, plain explainers about interest and debt. Each has a little example you can change." />
      <Section>
        <nav aria-label="Topics">
          <TopicList topics={learn.filter(t => !t.group)} />
          <Typography variant="h2" component="h2" sx={{ mt: 3 }}>New to the US?</Typography>
          <Typography color="text.secondary">Plain guides to credit if you are just starting out here.</Typography>
          <TopicList topics={learn.filter(t => t.group)} />
        </nav>
      </Section>
    </Page>
  );
  const body = topic.body.slice(0, -1);
  return (
    <Page narrow>
      <PageHeader title={topic.title} what={topic.summary} extra={<Link component={RouterLink} to="/learn">Back to Learn</Link>} />
      <Section><Stack spacing={2}>{body.map(p => <Typography key={p}>{p}</Typography>)}</Stack></Section>
      {topic.widget && <Live key={topic.slug} topic={topic} />}
      {topic.verified && <Typography variant="body2" color="text.secondary">Last checked {prettyLong(topic.verified)}.</Typography>}
      <Typography variant="body2" color="text.secondary">{topic.group ? topic.body.at(-1) : DISCLAIMER}</Typography>
      {(topic.links?.length ?? 0) > 0 && (
        <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
          <Typography sx={{ fontWeight: 600 }}>Useful tools</Typography>
          {topic.links?.map(k => <Link key={k.to} component={RouterLink} to={k.to}>{k.label}</Link>)}
        </Stack>
      )}
      {topic.related.length > 0 && (
        <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
          <Typography sx={{ fontWeight: 600 }}>Keep reading</Typography>
          {topic.related.map(r => <Link key={r} component={RouterLink} to={`/learn/${r}`}>{learn.find(t => t.slug === r)?.title}</Link>)}
        </Stack>
      )}
      {!topic.group && <LinkButton to="/debts" size="large" fullWidth>Go to My debts</LinkButton>}
    </Page>
  );
}
