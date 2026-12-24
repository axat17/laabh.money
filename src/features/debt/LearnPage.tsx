import { useMemo, useState } from 'react';
import { Link as RouterLink, Navigate, useParams } from 'react-router-dom';
import { Box, List, ListButton, ListItem, ListText, Slider, Stack, Text } from '../../ui';
import { ChevronRightIcon } from '../../ui/icons';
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
        <Text color="secondary">Try it. Move the sliders.</Text>
        {widget.inputs.map(i => (
          <Stack spacing={0.5} key={i.id}>
            <Stack direction="row" style={{ justifyContent: 'space-between' }}><Text id={`l-${i.id}`}>{i.label}</Text><Text style={{ fontWeight: 600 }}>{fmtVal(vals[i.id], i.unit)}</Text></Stack>
            <Slider min={i.min} max={i.max} step={i.step} value={vals[i.id]} onChange={(_, v) => setVals(s => ({ ...s, [i.id]: v as number }))} aria-labelledby={`l-${i.id}`} />
          </Stack>
        ))}
        <Box aria-live="polite" aria-atomic="true" style={{ padding: 24 }}>
          <Text variant="h3" component="p">{out.headline}</Text>
          {out.lines.map(l => <Text key={l} style={{ marginTop: 8 }}>{l}</Text>)}
        </Box>
      </Stack>
    </Section>
  );
}

function TopicList({ topics }: { topics: Topic[] }) {
  return (
    <List>
      {topics.map(t => (
        <ListItem key={t.slug} flush><ListButton to={`/learn/${t.slug}`} divider>
          <ListText primary={t.title} secondary={t.summary} bold />
          <ChevronRightIcon color="action" />
        </ListButton></ListItem>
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
          <Text variant="h2" component="h2" style={{ marginTop: 24 }}>New to the US?</Text>
          <Text color="secondary">Plain guides to credit if you are just starting out here.</Text>
          <TopicList topics={learn.filter(t => t.group)} />
        </nav>
      </Section>
    </Page>
  );
  const body = topic.body.slice(0, -1);
  return (
    <Page narrow>
      <PageHeader title={topic.title} what={topic.summary} extra={<RouterLink to="/learn">Back to Learn</RouterLink>} />
      <Section><Stack spacing={2}>{body.map(p => <Text key={p}>{p}</Text>)}</Stack></Section>
      {topic.widget && <Live key={topic.slug} topic={topic} />}
      {topic.verified && <Text variant="body2" color="secondary">Last checked {prettyLong(topic.verified)}.</Text>}
      <Text variant="body2" color="secondary">{topic.group ? topic.body.at(-1) : DISCLAIMER}</Text>
      {(topic.links?.length ?? 0) > 0 && (
        <Stack spacing={1} style={{ alignItems: 'flex-start' }}>
          <Text style={{ fontWeight: 600 }}>Useful tools</Text>
          {topic.links?.map(k => <RouterLink key={k.to} to={k.to}>{k.label}</RouterLink>)}
        </Stack>
      )}
      {topic.related.length > 0 && (
        <Stack spacing={1} style={{ alignItems: 'flex-start' }}>
          <Text style={{ fontWeight: 600 }}>Keep reading</Text>
          {topic.related.map(r => <RouterLink key={r} to={`/learn/${r}`}>{learn.find(t => t.slug === r)?.title}</RouterLink>)}
        </Stack>
      )}
      {!topic.group && <LinkButton to="/debts" size="large" fullWidth>Go to My debts</LinkButton>}
    </Page>
  );
}
