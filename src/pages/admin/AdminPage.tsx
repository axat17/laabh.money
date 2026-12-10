// #/admin — the owner's back office (docs/ADMIN.md). Shown only when admin_status() answers; everyone else sees
// "Page not found" and there is no link to it anywhere. Postgres checks every read and write again (RLS + RPCs).
import { useCallback, useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button, { type ButtonProps } from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Drawer from '@mui/material/Drawer';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import { Page, PageHeader, Section, useToast } from '../../components/common';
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
const STATUS_COLOR: Record<string, 'success' | 'warning' | 'default' | 'info' | 'error'> = { published: 'success', draft: 'warning', archived: 'default', new: 'info', done: 'success', spam: 'error' };
const json = (v: unknown) => JSON.stringify(v, null, 2);
const Block = Section;
const Code = ({ children }: { children: React.ReactNode }) => <Box component="code" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12 }}>{children}</Box>;
const Select = ({ label, value, onChange, options, ...rest }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; id?: string; sx?: object }) => (
  <TextField select label={label} value={value} onChange={e => onChange(e.target.value)} slotProps={{ select: { native: true } }} {...rest}>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</TextField>
);

/** A button that asks "are you sure?" first. */
function ConfirmButton({ title, okText, danger, onConfirm, children, ...btn }: { title: string; okText: string; danger?: boolean; onConfirm: () => void | Promise<void> } & Omit<ButtonProps, 'onConfirm'>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button {...btn} onClick={e => { e.stopPropagation(); setOpen(true); }}>{children}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} aria-labelledby="confirm-title">
        <DialogTitle id="confirm-title">{title}</DialogTitle>
        <DialogActions><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="contained" color={danger ? 'error' : 'primary'} onClick={async () => { setOpen(false); await onConfirm(); }}>{okText}</Button></DialogActions>
      </Dialog>
    </>
  );
}

interface Col<T> { title: string; render: (r: T) => React.ReactNode }
/** A plain table with paging. */
function DataRows<T extends { id: string | number }>({ rows, cols, pageSize, empty, onRow, label }: { rows: T[] | null; cols: Col<T>[]; pageSize: number; empty: string; onRow?: (r: T) => void; label: string }) {
  const [page, setPage] = useState(0);
  if (!rows) return <LinearProgress aria-label="Loading" />;
  const last = Math.max(0, Math.ceil(rows.length / pageSize) - 1);
  const p = Math.min(page, last);
  return (
    <>
      <TableContainer><Table size="small" aria-label={label}>
        <TableHead><TableRow>{cols.map(c => <TableCell key={c.title || 'actions'}>{c.title || <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Actions</Box>}</TableCell>)}</TableRow></TableHead>
        <TableBody>
          {rows.slice(p * pageSize, (p + 1) * pageSize).map(r => (
            <TableRow key={r.id} hover={!!onRow} onClick={onRow ? () => onRow(r) : undefined} sx={onRow ? { cursor: 'pointer' } : undefined}>
              {cols.map(c => <TableCell key={c.title || 'actions'} sx={{ verticalAlign: 'top' }}>{c.render(r)}</TableCell>)}
            </TableRow>
          ))}
          {!rows.length && <TableRow><TableCell colSpan={cols.length}><Typography color="text.secondary">{empty}</Typography></TableCell></TableRow>}
        </TableBody>
      </Table></TableContainer>
      {rows.length > pageSize && <TablePagination component="div" count={rows.length} page={p} rowsPerPage={pageSize} rowsPerPageOptions={[pageSize]} onPageChange={(_, n) => setPage(n)} />}
    </>
  );
}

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

  const [tab, setTab] = useState('overview');
  if (state === 'checking') return <Page><PageHeader title="Admin" docTitle="Admin" /><Block><Typography color="text.secondary" role="status">Checking your access…</Typography></Block></Page>;
  if (state === 'no' || !api || !status) return <NotFound />;
  const tabs: { key: string; label: string; body: React.ReactNode }[] = [
    { key: 'overview', label: 'Overview', body: <Overview api={api} status={status} onChange={() => refresh(api)} /> },
    { key: 'suggestions', label: `Suggestions${status.openProposals ? ` (${status.openProposals})` : ''}`, body: <Suggestions api={api} onChange={() => refresh(api)} /> },
    ...KINDS.map(k => ({ key: k.kind, label: k.label, body: <Catalog key={k.kind} api={api} kind={k.kind} onChange={() => refresh(api)} /> })),
    { key: 'feedback', label: `Feedback${status.newFeedback ? ` (${status.newFeedback})` : ''}`, body: <Feedback api={api} onChange={() => refresh(api)} /> },
    { key: 'settings', label: 'Settings', body: <Settings api={api} status={status} onChange={() => refresh(api)} /> },
  ];
  return (
    <Page>
      <PageHeader title="Admin" what="Keep the card facts right, answer suggestions and publish." />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto" aria-label="Admin sections">
        {tabs.map(t => <Tab key={t.key} value={t.key} label={t.label} id={`adm-tab-${t.key}`} aria-controls="adm-panel" />)}
      </Tabs>
      <Box role="tabpanel" id="adm-panel" aria-labelledby={`adm-tab-${tab}`}>{tabs.find(t => t.key === tab)?.body}</Box>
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
    <Stack spacing={2}>
      <Grid container spacing={2}>
        {([['Open suggestions', status.openProposals], ['New feedback', status.newFeedback], ['Drafts', status.drafts]] as const).map(([l, v]) => (
          <Grid key={l} size={{ xs: 12, sm: 4 }}><Card><CardContent><Typography color="text.secondary">{l}</Typography><Typography variant="h1" component="p">{v}</Typography></CardContent></Card></Grid>
        ))}
      </Grid>
      <Block title="Publish" description={`Last published: ${when(status.lastPublishAt)}. Last checker run: ${when(status.lastRunAt)}.`}>
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          {!canPublish && <Alert severity="info">Add a GitHub publish token or a deploy hook in Settings first.</Alert>}
          <Button variant="contained" loading={busy} disabled={!canPublish} onClick={publish}>Publish now</Button>
        </Stack>
      </Block>
    </Stack>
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
  if (err) return <Alert severity="error">{err}</Alert>;
  return (
    <DataRows<Proposal> label="Suggestions" rows={rows} pageSize={20} empty="Nothing waiting. Nice."
      cols={[
        { title: 'Item', render: p => <><b>{p.item_id}</b><Typography color="text.secondary" component="div">{p.kind} · {p.path.join('.')}</Typography></> },
        { title: 'Now', render: p => <Code>{json(p.current_value)}</Code> },
        { title: 'Suggested', render: p => <Code>{json(p.proposed_value)}</Code> },
        { title: 'Why', render: p => <>{p.evidence && <div>{p.evidence}</div>}{p.source_url && <Link href={p.source_url} target="_blank" rel="noreferrer noopener">Source</Link>} <Chip size="small" variant="outlined" label={p.confidence} /></> },
        { title: '', render: p => <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}><Button variant="outlined" onClick={() => decide(p, true)}>Accept</Button><Button onClick={() => decide(p, false)}>Dismiss</Button></Stack> },
      ]} />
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
  if (err) return <Alert severity="error">{err}</Alert>;
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TextField type="search" label="Search" placeholder="Search by name or id" value={q} onChange={e => setQ(e.target.value)} sx={{ flex: '1 1 240px', width: 'auto' }} />
        {kind === 'card' && <Select label="Bank" value={issuer} onChange={setIssuer} options={[{ value: 'all', label: 'All banks' }, ...issuers.map(i => ({ value: i, label: i }))]} />}
        <Select label="Status" value={st} onChange={v => setSt(v as typeof st)}
          options={[{ value: 'all', label: 'Any status' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }, { value: 'archived', label: 'Archived' }, ...(kind === 'card' ? [{ value: 'stale', label: 'Not checked in 90 days' }] : [])]} />
        <Button variant="contained" size="large" onClick={() => setEdit('new')}>Add</Button>
      </Stack>
      <DataRows<CatalogItem> label="Items" rows={rows ? shown : null} pageSize={25} onRow={setEdit}
        empty={rows?.length ? 'Nothing matches.' : 'Nothing here yet. Use “Import starting data” in Settings.'}
        cols={[
          { title: 'Name', render: r => <><b>{String(r.data.name ?? r.id)}</b><Typography color="text.secondary" component="div">{r.id}</Typography></> },
          { title: 'Status', render: r => <Chip size="small" color={STATUS_COLOR[r.status]} variant="outlined" label={r.status} /> },
          { title: 'Updated', render: r => <span>{when(r.updated_at)}</span> },
          { title: '', render: r => <Button onClick={e => { e.stopPropagation(); setEdit(r); }}>Edit</Button> },
        ]} />
      {edit && <ItemEditor api={api} kind={kind} item={edit === 'new' ? null : edit} onClose={(changed) => { setEdit(null); if (changed) { void load(); onChange(); } }} />}
    </Stack>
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
    <Stack spacing={1} data-testid="admin-picture">
      <TextField id="admin-image" label="Image URL (card picture)" value={draft} error={!ok} placeholder="https://… (the card issuer’s own website)" disabled={!data}
        onChange={e => { setDraft(e.target.value); setBroken(false); const u = e.target.value.trim(); if (u && isAllowedImage({ url: u })) apply(u); }} />
      {!ok && <Typography color="error">Use an https link on the card issuer’s own website.</Typography>}
      {url && ok && (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Box sx={{ width: 96, aspectRatio: '1.586', bgcolor: '#fff', border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden', position: 'relative', flex: 'none' }}>
            {broken
              ? <Typography variant="caption" color="text.secondary" sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>Can’t load it</Typography>
              : <Box component="img" src={url} alt="Preview of the card picture" referrerPolicy="no-referrer" loading="lazy" decoding="async" sx={{ position: 'absolute', inset: 0, width: 1, height: 1, objectFit: 'contain' }}
                  onLoad={e => { const { naturalWidth: w, naturalHeight: h } = e.currentTarget; if (w && h && url === current) apply(url, { w, h }); }} onError={() => setBroken(true)} />}
          </Box>
          <Button variant="outlined" onClick={() => { setDraft(''); setBroken(false); apply(null); }}>Remove picture</Button>
        </Stack>
      )}
      {!url && current === '' && <Typography color="text.secondary">No picture. The generated art is used.</Typography>}
    </Stack>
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
    <Drawer anchor="right" open onClose={() => onClose(false)} slotProps={{ paper: { sx: { width: 720, maxWidth: '100%' }, 'aria-labelledby': 'admin-edit-title', role: 'dialog' } as never }}>
      <Stack direction="row" sx={{ p: 2, alignItems: 'center', justifyContent: 'space-between', borderBottom: 1, borderColor: 'divider' }}>
        <Typography variant="h2" component="h2" id="admin-edit-title">{item ? `Edit ${String(item.data.name ?? item.id)}` : 'Add new'}</Typography>
        <IconButton aria-label="Close" onClick={() => onClose(false)}><CloseIcon /></IconButton>
      </Stack>
      <Stack spacing={2} sx={{ p: 2, flex: 1, overflowY: 'auto' }}>
        <TextField id="admin-id" label="Id" value={id} disabled={!!item} onChange={e => setId(e.target.value)} placeholder="like amex-gold" />
        <Select id="admin-status" label="Status" value={status} onChange={v => setStatus(v as ItemStatus)} options={['draft', 'published', 'archived'].map(s => ({ value: s, label: s }))} />
        {kind === 'card' && <PictureField text={text} setText={setText} today={today} />}
        <TextField id="admin-json" label="Data (JSON)" multiline minRows={10} maxRows={28} value={text} onChange={e => setText(e.target.value)} spellCheck={false} slotProps={{ htmlInput: { style: { fontFamily: 'ui-monospace, Menlo, Consolas, monospace', fontSize: 12 } } }} />
        {problem && <Alert severity="error">{problem}</Alert>}
        {item && <Block title="History">
          {!hist ? <Typography color="text.secondary">Loading…</Typography> : !hist.length ? <Typography color="text.secondary">No changes yet.</Typography> :
            <List disablePadding>{hist.map((h, i) => (
              <ListItem key={i} divider disableGutters sx={{ display: 'block' }}>
                <b>{h.action}</b> <Typography component="span" color="text.secondary">{when(h.changed_at)}</Typography>
                <div>{h.status_before !== h.status_after ? `${h.status_before ?? '—'} → ${h.status_after ?? '—'} · ` : ''}{diffKeys(h.before, h.after).join(', ') || 'no field changes'}</div>
                {(h.before ?? h.after) && <Button size="small" onClick={() => restore(h)}>Load {h.before ? 'version before this' : 'this version'}</Button>}
              </ListItem>))}</List>}
        </Block>}
      </Stack>
      <Stack direction="row" spacing={1} useFlexGap sx={{ p: 2, borderTop: 1, borderColor: 'divider', flexWrap: 'wrap' }}>
        <Button variant="contained" loading={busy} onClick={save}>Save</Button>
        <Button variant="outlined" onClick={check}>Check</Button>
        {item && <ConfirmButton title="Delete this item?" okText="Delete" danger color="error" variant="outlined" onConfirm={remove}>Delete</ConfirmButton>}
      </Stack>
    </Drawer>
  );
}

function Feedback({ api, onChange }: { api: AdminApi; onChange: () => void }) {
  const [rows, setRows] = useState<FeedbackRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [show, setShow] = useState<'new' | 'all'>('new');
  const load = useCallback(async () => { const r = await api.listFeedback(); if (r.ok) setRows(r.data); else setErr(r.error); }, [api]);
  useEffect(() => { void load(); }, [load]);
  const act = async (p: Promise<{ ok: boolean }>) => { await p; void load(); onChange(); };
  if (err) return <Alert severity="error">{err}</Alert>;
  return (
    <Stack spacing={2}>
      <Select label="Show" value={show} onChange={v => setShow(v as 'new' | 'all')} sx={{ maxWidth: 220 }} options={[{ value: 'new', label: 'New only' }, { value: 'all', label: 'Everything' }]} />
      <DataRows<FeedbackRow> label="Feedback" rows={rows ? rows.filter(r => show === 'all' || r.status === 'new') : null} pageSize={20} empty="No new messages."
        cols={[
          { title: 'Message', render: r => <><div style={{ whiteSpace: 'pre-wrap' }}>{r.message}</div><Typography color="text.secondary" component="div">{r.kind}{r.context ? ` · ${r.context}` : ''} · {when(r.created_at)}</Typography></> },
          { title: 'Status', render: r => <Chip size="small" color={STATUS_COLOR[r.status]} variant="outlined" label={r.status} /> },
          { title: '', render: r => <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {r.status !== 'done' && <Button variant="outlined" onClick={() => act(api.setFeedbackStatus(r.id, 'done'))}>Done</Button>}
            {r.status !== 'spam' && <Button onClick={() => act(api.setFeedbackStatus(r.id, 'spam'))}>Spam</Button>}
            <ConfirmButton title="Delete this message?" okText="Delete" danger color="error" onConfirm={() => act(api.deleteFeedback(r.id))}>Delete</ConfirmButton>
          </Stack> },
        ]} />
    </Stack>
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
    <Stack spacing={2}>
      <Block title="Publish to GitHub" description={status.githubPublishSet ? `On, for ${status.githubRepo ?? 'your repo'}. Paste a new token to replace it; leave it empty and save to turn it off.` : 'Publishing commits the data files to your repo, which redeploys the site.'}>
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          <TextField id="gh-repo" label="Repo (owner/name)" value={repo} onChange={e => setRepo(e.target.value)} placeholder="owner/repo" autoComplete="off" />
          <TextField id="gh-token" label="Fine-grained token (contents: read and write)" type="password" value={token} onChange={e => setToken(e.target.value)} autoComplete="off" />
          <Button variant="outlined" onClick={saveGithub}>Save</Button>
        </Stack>
      </Block>
      <Block title="Deploy hook" description={status.deployHookSet ? 'A deploy hook is saved.' : 'Optional: a Cloudflare Pages deploy hook URL.'}>
        <Stack direction="row" spacing={1}>
          <TextField label="Deploy hook URL" value={hook} onChange={e => setHook(e.target.value)} placeholder="https://api.cloudflare.com/…" autoComplete="off" />
          <Button variant="outlined" onClick={saveHook}>Save</Button>
        </Stack>
      </Block>
      <Block title="Bot tokens" description="For the price checker. A token is shown once; keep it in the bot’s secrets.">
        <Stack spacing={2}>
          {newBot && <Alert severity="success" onClose={() => setNewBot(null)}><b>New token (copy it now)</b><div><Code>{newBot}</Code></div></Alert>}
          <Stack direction="row" spacing={1}>
            <TextField label="Token name" value={label} onChange={e => setLabel(e.target.value)} placeholder="Name, like weekly-checker" />
            <Button variant="outlined" onClick={createBot}>Create</Button>
          </Stack>
          <DataRows<BotToken> label="Bot tokens" rows={bots} pageSize={50} empty="No tokens."
            cols={[
              { title: 'Name', render: b => b.label },
              { title: 'Made', render: b => when(b.created_at) },
              { title: '', render: b => <ConfirmButton title="Revoke this token?" okText="Revoke" danger color="error" onConfirm={async () => { say(await api.revokeBotToken(b.id), 'Revoked.'); void loadBots(); }}>Revoke</ConfirmButton> },
            ]} />
        </Stack>
      </Block>
      <Block title="Import starting data" description="Copies the cards, currencies, stores and sources the site ships with into the database as published. Items already there are not touched.">
        <ConfirmButton title="Import the starting data?" okText="Import" variant="outlined" loading={importing} onConfirm={importAll}>Import starting data</ConfirmButton>
      </Block>
    </Stack>
  );
}
