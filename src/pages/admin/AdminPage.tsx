// #/admin — the owner's back office (docs/ADMIN.md). Shown only when admin_status() answers; everyone else sees
// "Page not found" and there is no link to it anywhere. Postgres checks every read and write again (RLS + RPCs).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Col, Flex, Input, Popconfirm, Row, Select, Space, Statistic, Table, Tabs, Tag, Timeline, Typography } from '../../components/kit';
import { Page, useToast } from '../../components/common';
import { Block, PageHeader, Sheet } from '../../components/blocks';
import { useAuth } from '../../lib/auth';
import { useData } from '../../lib/data';
import { isAllowedImage } from '../../lib/imageHosts';
import { useToday } from '../../lib/useToday';
import { NotFound } from '../../App';
import {
  KINDS, diffKeys, getAdminApi, isStale, startingRows, validateItem, withImage,
  type AdminApi, type AdminStatus, type BotToken, type CatalogItem, type FeedbackRow, type HistoryRow, type ItemStatus, type Kind, type Proposal,
} from '../../lib/admin';

const when = (s: string | null | undefined) => (s ? new Date(s).toLocaleString() : 'Never');
const STATUS_TAG: Record<string, string> = { published: 'green', draft: 'warning', archived: 'default', new: 'blue', done: 'green', spam: 'red' };
const json = (v: unknown) => JSON.stringify(v, null, 2);

export default function AdminPage() {
  const auth = useAuth();
  const [api, setApi] = useState<AdminApi | null>(null);
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [state, setState] = useState<'checking' | 'yes' | 'no'>('checking');

  const refresh = useCallback(async (a: AdminApi) => {
    const r = await a.status();
    if (r.ok) { setStatus(r.data); setState('yes'); } else setState('no');
  }, []);
  useEffect(() => {
    if (auth.loading) return;
    if (!auth.user) { setState('no'); return; }
    let live = true;
    getAdminApi().then(a => { if (!live) return; if (!a) { setState('no'); return; } setApi(a); void refresh(a); });
    return () => { live = false; };
  }, [auth.loading, auth.user, refresh]);

  if (state === 'checking') return <Page><PageHeader title="Admin" docTitle="Admin" /><Block><Typography.Text type="secondary" role="status">Checking your access…</Typography.Text></Block></Page>;
  if (state === 'no' || !api || !status) return <NotFound />;
  return (
    <Page>
      <PageHeader title="Admin" what="Keep the card facts right, answer suggestions and publish." />
      <Tabs
        defaultActiveKey="overview"
        items={[
          { key: 'overview', label: 'Overview', children: <Overview api={api} status={status} onChange={() => refresh(api)} /> },
          { key: 'suggestions', label: `Suggestions${status.openProposals ? ` (${status.openProposals})` : ''}`, children: <Suggestions api={api} onChange={() => refresh(api)} /> },
          ...KINDS.map(k => ({ key: k.kind, label: k.label, children: <Catalog api={api} kind={k.kind} onChange={() => refresh(api)} /> })),
          { key: 'feedback', label: `Feedback${status.newFeedback ? ` (${status.newFeedback})` : ''}`, children: <Feedback api={api} onChange={() => refresh(api)} /> },
          { key: 'settings', label: 'Settings', children: <Settings api={api} status={status} onChange={() => refresh(api)} /> },
        ]}
      />
    </Page>
  );
}

function Overview({ api, status, onChange }: { api: AdminApi; status: AdminStatus; onChange: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const canPublish = status.githubPublishSet || status.deployHookSet;
  const publish = async () => {
    setBusy(true);
    const r = await api.publish();
    setBusy(false);
    toast(r.ok ? { text: 'Publishing started. The site updates in a few minutes.', tone: 'success' } : { text: r.error, tone: 'error' });
    onChange();
  };
  return (
    <Flex vertical gap={16}>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={8}><Card><Statistic title="Open suggestions" value={status.openProposals} /></Card></Col>
        <Col xs={24} sm={8}><Card><Statistic title="New feedback" value={status.newFeedback} /></Card></Col>
        <Col xs={24} sm={8}><Card><Statistic title="Drafts" value={status.drafts} /></Card></Col>
      </Row>
      <Block title="Publish" description={`Last published: ${when(status.lastPublishAt)}. Last checker run: ${when(status.lastRunAt)}.`}>
        {!canPublish && <Alert type="info" showIcon title="Add a GitHub publish token or a deploy hook in Settings first." />}
        <Button type="primary" loading={busy} disabled={!canPublish} onClick={publish}>Publish now</Button>
      </Block>
    </Flex>
  );
}

function Suggestions({ api, onChange }: { api: AdminApi; onChange: () => void }) {
  const toast = useToast();
  const [rows, setRows] = useState<Proposal[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => { const r = await api.listProposals(); if (r.ok) setRows(r.data); else setErr(r.error); }, [api]);
  useEffect(() => { void load(); }, [load]);
  const decide = async (p: Proposal, accept: boolean) => {
    const r = await api.decideProposal(p.id, accept);
    toast(r.ok ? { text: accept ? 'Change saved as a draft.' : 'Suggestion dismissed.', tone: 'success' } : { text: r.error, tone: 'error' });
    void load(); onChange();
  };
  if (err) return <Alert type="error" showIcon title={err} />;
  return (
    <Table<Proposal> rowKey="id" loading={!rows} dataSource={rows ?? []} pagination={{ pageSize: 20 }} scroll={{ x: true }}
      locale={{ emptyText: 'Nothing waiting. Nice.' }}
      columns={[
        { title: 'Item', render: (_, p) => <><b>{p.item_id}</b><div><Typography.Text type="secondary">{p.kind} · {p.path.join('.')}</Typography.Text></div></> },
        { title: 'Now', render: (_, p) => <code style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12 }}>{json(p.current_value)}</code> },
        { title: 'Suggested', render: (_, p) => <code style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12 }}>{json(p.proposed_value)}</code> },
        { title: 'Why', render: (_, p) => <>{p.evidence && <div>{p.evidence}</div>}{p.source_url && <a href={p.source_url} target="_blank" rel="noreferrer noopener">Source</a>} <Tag>{p.confidence}</Tag></> },
        { title: '', render: (_, p) => <Space wrap><Button onClick={() => decide(p, true)}>Accept</Button><Button type="text" onClick={() => decide(p, false)}>Dismiss</Button></Space> },
      ]}
    />
  );
}

function Catalog({ api, kind, onChange }: { api: AdminApi; kind: Kind; onChange: () => void }) {
  const today = useToday();
  const [rows, setRows] = useState<CatalogItem[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [st, setSt] = useState<'all' | ItemStatus | 'stale'>('all');
  const [issuer, setIssuer] = useState<string>('all');
  const [edit, setEdit] = useState<CatalogItem | 'new' | null>(null);
  const load = useCallback(async () => { const r = await api.listItems(kind); if (r.ok) setRows(r.data); else setErr(r.error); }, [api, kind]);
  useEffect(() => { void load(); }, [load]);
  const issuers = useMemo(() => kind === 'card' ? [...new Set((rows ?? []).map(r => String(r.data.issuer ?? '')))].filter(Boolean).sort() : [], [rows, kind]);
  const shown = useMemo(() => (rows ?? []).filter(r => {
    const name = String(r.data.name ?? r.id).toLowerCase();
    if (q && !name.includes(q.toLowerCase()) && !r.id.includes(q.toLowerCase())) return false;
    if (issuer !== 'all' && r.data.issuer !== issuer) return false;
    if (st === 'stale') return isStale(r, today);
    return st === 'all' || r.status === st;
  }), [rows, q, st, issuer, today]);
  if (err) return <Alert type="error" showIcon title={err} />;
  return (
    <Flex vertical gap={16}>
      <Flex gap={8} wrap>
        <Input.Search allowClear placeholder="Search by name or id" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} />
        {kind === 'card' && <Select aria-label="Bank" value={issuer} onChange={setIssuer} options={[{ value: 'all', label: 'All banks' }, ...issuers.map(i => ({ value: i, label: i }))]} />}
        <Select aria-label="Status" value={st} onChange={v => setSt(v as typeof st)}
          options={[{ value: 'all', label: 'Any status' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }, { value: 'archived', label: 'Archived' }, ...(kind === 'card' ? [{ value: 'stale', label: 'Not checked in 90 days' }] : [])]} />
        <Button onClick={() => setEdit('new')}>Add</Button>
      </Flex>
      <Table<CatalogItem> rowKey="id" loading={!rows} dataSource={shown} pagination={{ pageSize: 25 }} scroll={{ x: true }}
        locale={{ emptyText: rows?.length ? 'Nothing matches.' : 'Nothing here yet. Use “Import starting data” in Settings.' }}
        onRow={r => ({ onClick: () => setEdit(r), style: { cursor: 'pointer' } })}
        columns={[
          { title: 'Name', render: (_, r) => <><b>{String(r.data.name ?? r.id)}</b><div><Typography.Text type="secondary">{r.id}</Typography.Text></div></> },
          { title: 'Status', render: (_, r) => <Tag color={STATUS_TAG[r.status]}>{r.status}</Tag> },
          { title: 'Updated', render: (_, r) => <span>{when(r.updated_at)}</span> },
          { title: '', render: (_, r) => <Button type="link" onClick={e => { e.stopPropagation(); setEdit(r); }}>Edit</Button> },
        ]}
      />
      {edit && <ItemEditor api={api} kind={kind} item={edit === 'new' ? null : edit} onClose={(changed) => { setEdit(null); if (changed) { void load(); onChange(); } }} />}
    </Flex>
  );
}

/** "Image URL" for a card: https on an issuer site only, with a preview and a way to remove it. Writes `image` into the JSON below. */
function PictureField({ text, setText, today }: { text: string; setText: (t: string) => void; today: string }) {
  let data: Record<string, unknown> | null = null;
  try { const d = JSON.parse(text); if (d && typeof d === 'object') data = d; } catch { /* the JSON box shows that problem */ }
  const current = (data?.image as { url?: string } | undefined)?.url ?? '';
  const [draft, setDraft] = useState(current);
  const [broken, setBroken] = useState(false);
  const url = draft.trim();
  const ok = !url || isAllowedImage({ url });
  const apply = (u: string | null, size?: { w: number; h: number }) => { if (data) setText(json(withImage(data, u, today, size))); };
  return (
    <Flex vertical gap={8} data-testid="admin-picture">
      <label htmlFor="admin-image">Image URL (card picture)</label>
      <Input id="admin-image" value={draft} status={ok ? undefined : 'error'} placeholder="https://… (the card issuer’s own website)" disabled={!data}
        onChange={e => { setDraft(e.target.value); setBroken(false); const u = e.target.value.trim(); if (u && isAllowedImage({ url: u })) apply(u); }} />
      {!ok && <Typography.Text type="danger">Use an https link on the card issuer’s own website.</Typography.Text>}
      {url && ok && (
        <Flex gap={12} align="center">
          <span style={{ width: 96, aspectRatio: '1.586', background: '#fff', border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden', display: 'block', position: 'relative', flex: 'none' }}>
            {broken
              ? <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: 'var(--muted-foreground)', textAlign: 'center' }}>Can’t load it</span>
              : <img src={url} alt="Preview of the card picture" referrerPolicy="no-referrer" loading="lazy" decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }}
                  onLoad={e => { const { naturalWidth: w, naturalHeight: h } = e.currentTarget; if (w && h && url === current) apply(url, { w, h }); }} onError={() => setBroken(true)} />}
          </span>
          <Button onClick={() => { setDraft(''); setBroken(false); apply(null); }}>Remove picture</Button>
        </Flex>
      )}
      {!url && current === '' && <Typography.Text type="secondary">No picture. The generated art is used.</Typography.Text>}
    </Flex>
  );
}

function ItemEditor({ api, kind, item, onClose }: { api: AdminApi; kind: Kind; item: CatalogItem | null; onClose: (changed: boolean) => void }) {
  const toast = useToast();
  const [id, setId] = useState(item?.id ?? '');
  const [text, setText] = useState(item ? json(item.data) : '{\n  \n}');
  const [status, setStatus] = useState<ItemStatus>(item?.status ?? 'draft');
  const [problem, setProblem] = useState<string | null>(null);
  const [hist, setHist] = useState<HistoryRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (item) void api.history(kind, item.id).then(r => setHist(r.ok ? r.data : [])); }, [api, kind, item]);

  const today = useToday();
  const parsed = (): unknown => { try { return JSON.parse(text); } catch { return undefined; } };
  const check = () => {
    const d = parsed();
    if (d === undefined) { setProblem('That is not valid JSON.'); return null; }
    const v = validateItem(kind, id.trim(), d);
    setProblem(v.ok ? null : v.error);
    return v.ok ? v.data : null;
  };
  const save = async () => {
    const d = check(); if (!d) return;
    setBusy(true);
    const r = await api.saveItem(kind, id.trim(), d, status);
    setBusy(false);
    if (!r.ok) { setProblem(r.error); return; }
    toast({ text: 'Saved.', tone: 'success' }); onClose(true);
  };
  const remove = async () => {
    const r = await api.deleteItem(kind, item!.id);
    if (!r.ok) { setProblem(r.error); return; }
    toast({ text: 'Deleted. You can restore it from its history.', tone: 'success' }); onClose(true);
  };
  const restore = (h: HistoryRow) => { const d = h.before ?? h.after; if (d) { setText(json(d)); setProblem(null); toast({ text: 'Old version loaded. Check it, then save.', tone: 'info' }); } };

  return (
    <Sheet open title={item ? `Edit ${String(item.data.name ?? item.id)}` : 'Add new'} onClose={() => onClose(false)} width={720}
      footer={<Space wrap>
        <Button type="primary" loading={busy} onClick={save}>Save</Button>
        <Button onClick={check}>Check</Button>
        {item && <Popconfirm title="Delete this item?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={remove}><Button danger>Delete</Button></Popconfirm>}
      </Space>}>
      <Flex vertical gap={16}>
        <label htmlFor="admin-id">Id</label>
        <Input id="admin-id" value={id} disabled={!!item} onChange={e => setId(e.target.value)} placeholder="like amex-gold" />
        <label htmlFor="admin-status">Status</label>
        <Select id="admin-status" value={status} onChange={v => setStatus(v as ItemStatus)} options={['draft', 'published', 'archived'].map(s => ({ value: s, label: s }))} />
        {kind === 'card' && <PictureField text={text} setText={setText} today={today} />}
        <label htmlFor="admin-json">Data (JSON)</label>
        <Input.TextArea id="admin-json" style={{ fontFamily: 'ui-monospace, Menlo, Consolas, monospace', fontSize: 12 }} value={text} onChange={e => setText(e.target.value)} autoSize={{ minRows: 10, maxRows: 28 }} spellCheck={false} />
        {problem && <Alert type="error" showIcon title={problem} />}
        {item && <Card size="small" title="History">
          {!hist ? <Typography.Text type="secondary">Loading…</Typography.Text> : !hist.length ? <Typography.Text type="secondary">No changes yet.</Typography.Text> :
            <Timeline items={hist.map(h => ({
              children: <div>
                <b>{h.action}</b> <Typography.Text type="secondary">{when(h.changed_at)}</Typography.Text>
                <div>{h.status_before !== h.status_after ? `${h.status_before ?? '—'} → ${h.status_after ?? '—'} · ` : ''}{diffKeys(h.before, h.after).join(', ') || 'no field changes'}</div>
                {(h.before ?? h.after) && <Button size="small" type="link" onClick={() => restore(h)}>Load {h.before ? 'version before this' : 'this version'}</Button>}
              </div>,
            }))} />}
        </Card>}
      </Flex>
    </Sheet>
  );
}

function Feedback({ api, onChange }: { api: AdminApi; onChange: () => void }) {
  const [rows, setRows] = useState<FeedbackRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [show, setShow] = useState<'new' | 'all'>('new');
  const load = useCallback(async () => { const r = await api.listFeedback(); if (r.ok) setRows(r.data); else setErr(r.error); }, [api]);
  useEffect(() => { void load(); }, [load]);
  const act = async (p: Promise<{ ok: boolean }>) => { await p; void load(); onChange(); };
  if (err) return <Alert type="error" showIcon title={err} />;
  return (
    <Flex vertical gap={16}>
      <Select aria-label="Show" value={show} onChange={setShow} style={{ maxWidth: 220 }} options={[{ value: 'new', label: 'New only' }, { value: 'all', label: 'Everything' }]} />
      <Table<FeedbackRow> rowKey="id" loading={!rows} dataSource={(rows ?? []).filter(r => show === 'all' || r.status === 'new')} pagination={{ pageSize: 20 }} scroll={{ x: true }}
        locale={{ emptyText: 'No new messages.' }}
        columns={[
          { title: 'Message', render: (_, r) => <><div style={{ whiteSpace: 'pre-wrap' }}>{r.message}</div><div><Typography.Text type="secondary">{r.kind}{r.context ? ` · ${r.context}` : ''} · {when(r.created_at)}</Typography.Text></div></> },
          { title: 'Status', render: (_, r) => <Tag color={STATUS_TAG[r.status]}>{r.status}</Tag> },
          { title: '', render: (_, r) => <Space wrap>
            {r.status !== 'done' && <Button onClick={() => act(api.setFeedbackStatus(r.id, 'done'))}>Done</Button>}
            {r.status !== 'spam' && <Button type="text" onClick={() => act(api.setFeedbackStatus(r.id, 'spam'))}>Spam</Button>}
            <Popconfirm title="Delete this message?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={() => act(api.deleteFeedback(r.id))}><Button type="text" danger>Delete</Button></Popconfirm>
          </Space> },
        ]}
      />
    </Flex>
  );
}

function Settings({ api, status, onChange }: { api: AdminApi; status: AdminStatus; onChange: () => void }) {
  const toast = useToast();
  const data = useData();
  const [repo, setRepo] = useState(status.githubRepo ?? '');
  const [token, setToken] = useState('');
  const [hook, setHook] = useState('');
  const [bots, setBots] = useState<BotToken[] | null>(null);
  const [label, setLabel] = useState('');
  const [newBot, setNewBot] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const loadBots = useCallback(async () => { const r = await api.listBotTokens(); setBots(r.ok ? r.data : []); }, [api]);
  useEffect(() => { void loadBots(); }, [loadBots]);
  const say = (r: { ok: boolean; error?: string }, ok: string) => toast(r.ok ? { text: ok, tone: 'success' } : { text: (r as { error: string }).error, tone: 'error' });

  const saveGithub = async () => { const r = await api.setGithubPublish(repo.trim(), token.trim()); say(r, token.trim() ? 'GitHub publishing saved.' : 'GitHub publishing turned off.'); setToken(''); onChange(); };
  const saveHook = async () => { const r = await api.setDeployHook(hook.trim()); say(r, hook.trim() ? 'Deploy hook saved.' : 'Deploy hook removed.'); setHook(''); onChange(); };
  const createBot = async () => { const r = await api.createBotToken(label.trim() || 'bot'); if (r.ok) { setNewBot(r.data); setLabel(''); void loadBots(); } else say(r, ''); };
  const importAll = async () => {
    setImporting(true);
    const sources = (await import('../../../scripts/watch/sources.json')).default as { cards?: Record<string, Record<string, unknown>> };
    const rows = startingRows({ cards: data.cards, currencies: data.currencies, merchants: data.merchants, sources: sources.cards ?? {} });
    const r = await api.importStartingData(rows);
    setImporting(false);
    say(r, r.ok ? `Imported. ${r.data} items checked; ones already there were kept.` : '');
    onChange();
  };

  return (
    <Flex vertical gap={16}>
      <Block title="Publish to GitHub" description={status.githubPublishSet ? `On, for ${status.githubRepo ?? 'your repo'}. Paste a new token to replace it; leave it empty and save to turn it off.` : 'Publishing commits the data files to your repo, which redeploys the site.'}>
        <Flex vertical gap={16}>
          <label htmlFor="gh-repo">Repo (owner/name)</label>
          <Input id="gh-repo" value={repo} onChange={e => setRepo(e.target.value)} placeholder="owner/repo" autoComplete="off" />
          <label htmlFor="gh-token">Fine-grained token (contents: read and write)</label>
          <Input.Password id="gh-token" value={token} onChange={e => setToken(e.target.value)} autoComplete="off" />
          <div><Button onClick={saveGithub}>Save</Button></div>
        </Flex>
      </Block>
      <Block title="Deploy hook" description={status.deployHookSet ? 'A deploy hook is saved.' : 'Optional: a Cloudflare Pages deploy hook URL.'}>
        <Space.Compact style={{ width: '100%' }}>
          <Input aria-label="Deploy hook URL" value={hook} onChange={e => setHook(e.target.value)} placeholder="https://api.cloudflare.com/…" autoComplete="off" />
          <Button onClick={saveHook}>Save</Button>
        </Space.Compact>
      </Block>
      <Block title="Bot tokens" description="For the price checker. A token is shown once; keep it in the bot’s secrets.">
        <Flex vertical gap={16}>
          {newBot && <Alert type="success" showIcon title="New token (copy it now)" description={<code style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12 }}>{newBot}</code>} closable={{ onClose: () => setNewBot(null) }} />}
          <Space.Compact style={{ width: '100%' }}>
            <Input aria-label="Token name" value={label} onChange={e => setLabel(e.target.value)} placeholder="Name, like weekly-checker" />
            <Button onClick={createBot}>Create</Button>
          </Space.Compact>
          <Table<BotToken> rowKey="id" size="small" loading={!bots} dataSource={bots ?? []} pagination={false} locale={{ emptyText: 'No tokens.' }}
            columns={[
              { title: 'Name', dataIndex: 'label' },
              { title: 'Made', render: (_, b) => when(b.created_at) },
              { title: '', render: (_, b) => <Popconfirm title="Revoke this token?" okText="Revoke" okButtonProps={{ danger: true }} onConfirm={async () => { say(await api.revokeBotToken(b.id), 'Revoked.'); void loadBots(); }}><Button type="text" danger>Revoke</Button></Popconfirm> },
            ]} />
        </Flex>
      </Block>
      <Block title="Import starting data" description="Copies the cards, currencies, stores and sources the site ships with into the database as published. Items already there are not touched.">
        <Popconfirm title="Import the starting data?" okText="Import" onConfirm={importAll}><Button loading={importing}>Import starting data</Button></Popconfirm>
      </Block>
    </Flex>
  );
}
