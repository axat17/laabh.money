-- PerkPilot admin + editable catalog.
-- Admin = a normal PerkPilot account whose user id is in public.admins AND who signed in with 2FA (aal2).
-- Nothing secret lives in the app: every check happens here, in Postgres, through RLS and RPCs.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_net with schema extensions;

-- 1) Admins (no API access at all; managed by SQL or by another admin through RPC) -------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from public, anon, authenticated;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 2) Catalog: one row per card / currency / curated store / watch source -----------------------
create table if not exists public.catalog_items (
  kind text not null check (kind in ('card', 'currency', 'merchant', 'source')),
  id text not null check (id ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 65536),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (kind, id)
);
alter table public.catalog_items enable row level security;
revoke all on public.catalog_items from public, anon, authenticated;
grant select on public.catalog_items to anon, authenticated;
grant insert, update, delete on public.catalog_items to authenticated;

drop policy if exists "published is public" on public.catalog_items;
create policy "published is public" on public.catalog_items
  for select to anon, authenticated using (status = 'published');
drop policy if exists "admins manage catalog" on public.catalog_items;
create policy "admins manage catalog" on public.catalog_items
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create or replace function public.catalog_items_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  if tg_op = 'UPDATE' then new.version := old.version + 1; end if;
  return new;
end $$;
drop trigger if exists catalog_items_touch on public.catalog_items;
create trigger catalog_items_touch before insert or update on public.catalog_items
  for each row execute function public.catalog_items_touch();

-- 3) Change history (audit log, written only by trigger) ---------------------------------------
create table if not exists public.catalog_history (
  id bigint generated always as identity primary key,
  kind text not null,
  item_id text not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  before jsonb,
  after jsonb,
  status_before text,
  status_after text,
  changed_at timestamptz not null default now(),
  changed_by uuid
);
create index if not exists catalog_history_item on public.catalog_history (kind, item_id, changed_at desc);
alter table public.catalog_history enable row level security;
revoke all on public.catalog_history from public, anon, authenticated;
grant select on public.catalog_history to authenticated;
drop policy if exists "admins read history" on public.catalog_history;
create policy "admins read history" on public.catalog_history
  for select to authenticated using ((select public.is_admin()));

create or replace function public.catalog_items_audit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.catalog_history (kind, item_id, action, before, after, status_before, status_after, changed_by)
  values (
    coalesce(new.kind, old.kind), coalesce(new.id, old.id), lower(tg_op),
    case when tg_op <> 'INSERT' then old.data end,
    case when tg_op <> 'DELETE' then new.data end,
    case when tg_op <> 'INSERT' then old.status end,
    case when tg_op <> 'DELETE' then new.status end,
    auth.uid());
  return null;
end $$;
revoke execute on function public.catalog_items_audit() from public, anon, authenticated;
drop trigger if exists catalog_items_audit on public.catalog_items;
create trigger catalog_items_audit after insert or update or delete on public.catalog_items
  for each row execute function public.catalog_items_audit();

-- 4) Card-watch proposals (bot suggests, admin decides) ---------------------------------------
create table if not exists public.proposals (
  id bigint generated always as identity primary key,
  kind text not null default 'card',
  item_id text not null,
  path text[] not null,                -- e.g. {annualFeeUsd} or {signupBonus,amount}; {} = new item
  current_value jsonb,
  proposed_value jsonb not null,
  evidence text check (evidence is null or char_length(evidence) <= 2000),
  source_url text check (source_url is null or source_url ~ '^https://'),
  confidence text not null default 'medium' check (confidence in ('low', 'medium', 'high')),
  status text not null default 'open' check (status in ('open', 'accepted', 'rejected', 'superseded')),
  run_id bigint,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid,
  note text check (note is null or char_length(note) <= 500)
);
create unique index if not exists proposals_open_unique
  on public.proposals (kind, item_id, path, md5(proposed_value::text)) where status = 'open';
alter table public.proposals enable row level security;
revoke all on public.proposals from public, anon, authenticated;
grant select, update, delete on public.proposals to authenticated;
drop policy if exists "admins manage proposals" on public.proposals;
create policy "admins manage proposals" on public.proposals
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create table if not exists public.watch_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  summary jsonb not null default '{}'::jsonb check (pg_column_size(summary) <= 262144)
);
alter table public.watch_runs enable row level security;
revoke all on public.watch_runs from public, anon, authenticated;
grant select on public.watch_runs to authenticated;
drop policy if exists "admins read runs" on public.watch_runs;
create policy "admins read runs" on public.watch_runs
  for select to authenticated using ((select public.is_admin()));

-- 5) Bot access: a long random token whose SHA-256 is stored here (raw token = GitHub secret) ---
create table if not exists public.bot_tokens (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  label text not null,
  created_at timestamptz not null default now()
);
alter table public.bot_tokens enable row level security;
revoke all on public.bot_tokens from public, anon, authenticated;

create or replace function public.bot_submit(p_token text, p_summary jsonb, p_proposals jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_run bigint; v_added int := 0; p jsonb;
begin
  if p_token is null or not exists (
    select 1 from public.bot_tokens t
    where t.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if jsonb_typeof(p_proposals) <> 'array' or jsonb_array_length(p_proposals) > 500 then
    raise exception 'bad proposals' using errcode = '22023';
  end if;
  insert into public.watch_runs (summary) values (coalesce(p_summary, '{}'::jsonb)) returning id into v_run;
  for p in select * from jsonb_array_elements(p_proposals) loop
    -- an older open proposal for the same field with a different value is superseded
    update public.proposals set status = 'superseded', decided_at = now()
     where status = 'open' and kind = coalesce(p ->> 'kind', 'card') and item_id = p ->> 'itemId'
       and path = coalesce(array(select jsonb_array_elements_text(p -> 'path')), '{}')
       and proposed_value is distinct from (p -> 'proposedValue');
    insert into public.proposals (kind, item_id, path, current_value, proposed_value, evidence, source_url, confidence, run_id)
    values (coalesce(p ->> 'kind', 'card'), p ->> 'itemId',
            coalesce(array(select jsonb_array_elements_text(p -> 'path')), '{}'),
            p -> 'currentValue', p -> 'proposedValue', left(p ->> 'evidence', 2000),
            p ->> 'sourceUrl', coalesce(p ->> 'confidence', 'medium'), v_run)
    on conflict do nothing;
    if found then v_added := v_added + 1; end if;
  end loop;
  return jsonb_build_object('run', v_run, 'added', v_added);
end $$;
revoke execute on function public.bot_submit(text, jsonb, jsonb) from public;
grant execute on function public.bot_submit(text, jsonb, jsonb) to anon, authenticated;

-- 6) Admin RPCs ---------------------------------------------------------------------------------
create or replace function public.admin_decide_proposal(p_id bigint, p_accept boolean, p_value jsonb default null, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.proposals;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into r from public.proposals where id = p_id and status = 'open' for update;
  if not found then raise exception 'proposal is not open' using errcode = 'P0002'; end if;
  if p_accept then
    if cardinality(r.path) = 0 then
      insert into public.catalog_items (kind, id, data, status)
      values (r.kind, r.item_id, coalesce(p_value, r.proposed_value), 'draft')
      on conflict (kind, id) do update set data = excluded.data;
    else
      update public.catalog_items
         set data = jsonb_set(data, r.path, coalesce(p_value, r.proposed_value), true)
       where kind = r.kind and id = r.item_id;
      if not found then raise exception 'item not found' using errcode = 'P0002'; end if;
    end if;
  end if;
  update public.proposals
     set status = case when p_accept then 'accepted' else 'rejected' end,
         decided_at = now(), decided_by = auth.uid(), note = left(p_note, 500)
   where id = p_id;
end $$;
revoke execute on function public.admin_decide_proposal(bigint, boolean, jsonb, text) from public, anon;
grant execute on function public.admin_decide_proposal(bigint, boolean, jsonb, text) to authenticated;

-- Private settings (deploy hook). Nobody can read them through the API, not even admins.
create table if not exists public.app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from public, anon, authenticated;

create or replace function public.admin_set_deploy_hook(p_url text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_url !~ '^https://api\.cloudflare\.com/client/v4/pages/webhooks/deploy_hooks/[A-Za-z0-9-]+$' then
    raise exception 'That is not a Cloudflare Pages deploy hook URL.' using errcode = '22023';
  end if;
  insert into public.app_settings (key, value) values ('deploy_hook', p_url)
  on conflict (key) do update set value = excluded.value, updated_at = now();
end $$;
revoke execute on function public.admin_set_deploy_hook(text) from public, anon;
grant execute on function public.admin_set_deploy_hook(text) to authenticated;

create or replace function public.admin_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'deployHookSet', exists (select 1 from public.app_settings where key = 'deploy_hook'),
    'lastPublishAt', (select updated_at from public.app_settings where key = 'last_publish'),
    'openProposals', (select count(*) from public.proposals where status = 'open'),
    'newFeedback', (select count(*) from public.feedback where status = 'new'),
    'drafts', (select count(*) from public.catalog_items where status = 'draft'),
    'lastRunAt', (select max(started_at) from public.watch_runs));
end $$;
revoke execute on function public.admin_status() from public, anon;
grant execute on function public.admin_status() to authenticated;

create or replace function public.admin_publish()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_url text; v_req bigint; v_last timestamptz;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select updated_at into v_last from public.app_settings where key = 'last_publish';
  if v_last is not null and v_last > now() - interval '2 minutes' then
    raise exception 'Published a moment ago. Wait 2 minutes.' using errcode = 'P0001';
  end if;
  select value into v_url from public.app_settings where key = 'deploy_hook';
  if v_url is null then raise exception 'Add the deploy hook in Admin → Settings first.' using errcode = 'P0002'; end if;
  select net.http_post(url := v_url, body := '{}'::jsonb) into v_req;  -- pg_net, async
  insert into public.app_settings (key, value) values ('last_publish', auth.uid()::text)
  on conflict (key) do update set value = excluded.value, updated_at = now();
  return jsonb_build_object('request', v_req);
end $$;
revoke execute on function public.admin_publish() from public, anon;
grant execute on function public.admin_publish() to authenticated;

-- 7) Feedback: admins can read, triage and delete -----------------------------------------------
alter table public.feedback add column if not exists status text not null default 'new'
  check (status in ('new', 'done', 'spam'));
grant select, update, delete on public.feedback to authenticated;
drop policy if exists "admins read feedback" on public.feedback;
create policy "admins read feedback" on public.feedback
  for select to authenticated using ((select public.is_admin()));
drop policy if exists "admins update feedback" on public.feedback;
create policy "admins update feedback" on public.feedback
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admins delete feedback" on public.feedback;
create policy "admins delete feedback" on public.feedback
  for delete to authenticated using ((select public.is_admin()));
