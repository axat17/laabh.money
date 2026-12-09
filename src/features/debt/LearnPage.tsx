import { useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Card, Flex, List, Slider, Typography, theme } from 'antd';
import { ChevronRight } from 'lucide-react';
import learn from '../../data/learn.json';
import { LinkButton, Page } from '../../components/common';
import { PageHeader } from '../../components/blocks';
import { widgetOut } from '../../lib/debt/learnMath';
import type { WidgetId } from '../../lib/debt/learnTypes';
import { DISCLAIMER } from '../../lib/debt/learnSchema';
import './debt.css';

type Topic = typeof learn[number];
const fmtVal = (v: number, unit: string) => (unit === '$' ? `$${v.toLocaleString('en-US')}` : unit === '%' ? `${v}%` : unit ? `${v} ${unit}` : String(v));

/** One tiny example the reader can change. */
function Live({ topic }: { topic: Topic }) {
  const { token } = theme.useToken();
  const [vals, setVals] = useState<Record<string, number>>(() => Object.fromEntries(topic.widget.inputs.map(i => [i.id, i.value])));
  const out = useMemo(() => widgetOut(topic.widget.id as WidgetId, vals), [topic, vals]);
  return (
    <Card className="debt-card" styles={{ body: { padding: 24 } }} aria-label="Try it">
      <Flex vertical gap={24}>
        <Typography.Text type="secondary" className="debt-label">Try it. Move the sliders.</Typography.Text>
        {topic.widget.inputs.map(i => (
          <Flex vertical gap={4} key={i.id}>
            <Flex justify="space-between"><label id={`l-${i.id}`} className="debt-label">{i.label}</label><Typography.Text strong className="debt-num">{fmtVal(vals[i.id], i.unit)}</Typography.Text></Flex>
            <Slider min={i.min} max={i.max} step={i.step} value={vals[i.id]} onChange={v => setVals(s => ({ ...s, [i.id]: v }))} aria-labelledby={`l-${i.id}`} tooltip={{ open: false }} />
          </Flex>
        ))}
        <div aria-live="polite" aria-atomic="true" style={{ background: token.colorPrimaryBg, borderRadius: 16, padding: 24 }}>
          <p className="debt-mid">{out.headline}</p>
          {out.lines.map(l => <Typography.Paragraph key={l} className="debt-label" style={{ margin: '8px 0 0' }}>{l}</Typography.Paragraph>)}
        </div>
      </Flex>
    </Card>
  );
}

export default function LearnPage() {
  const { slug } = useParams();
  const topic = slug ? learn.find(t => t.slug === slug) : undefined;
  if (slug && !topic) return <Navigate to="/learn" replace />; // unknown topic: back to the list
  if (!topic) return (
    <Page narrow className="debt-page">
      <PageHeader title="Learn" what="Short, plain explainers about interest and debt. Each has a little example you can change." />
      <Card className="debt-card" styles={{ body: { padding: '8px 24px' } }}>
        <nav aria-label="Topics">
          <List dataSource={learn} renderItem={t => (
            <List.Item extra={<ChevronRight size={16} aria-hidden="true" />} style={{ paddingBlock: 16 }}>
              <List.Item.Meta title={<Link to={`/learn/${t.slug}`} className="debt-label">{t.title}</Link>} description={t.summary} />
            </List.Item>
          )} />
        </nav>
      </Card>
    </Page>
  );
  const body = topic.body.slice(0, -1);
  return (
    <Page narrow className="debt-page">
      <PageHeader title={topic.title} what={topic.summary} eyebrow={<Link to="/learn">Learn</Link>} />
      <Card className="debt-card" styles={{ body: { padding: 24 } }}>
        <Flex vertical gap={16}>{body.map(p => <Typography.Paragraph key={p} className="debt-label" style={{ margin: 0 }}>{p}</Typography.Paragraph>)}</Flex>
      </Card>
      <Live key={topic.slug} topic={topic} />
      <Typography.Text type="secondary" className="debt-small">{DISCLAIMER}</Typography.Text>
      {topic.related.length > 0 && (
        <Flex vertical gap={8}>
          <Typography.Text strong className="debt-label">Keep reading</Typography.Text>
          {topic.related.map(r => <Link key={r} to={`/learn/${r}`}>{learn.find(t => t.slug === r)?.title}</Link>)}
        </Flex>
      )}
      <LinkButton to="/debts" type="primary" size="large" block>Go to My debts</LinkButton>
    </Page>
  );
}
