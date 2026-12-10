-- Laabh account sync: database schema for Supabase (Postgres).
--
-- Safe to run more than once (idempotent). Two ways to apply it:
--   1. Automatic: GitHub Actions -> "Supabase setup" workflow (runs `supabase db push`, which applies
--      supabase/migrations/20261209000000_wallets.sql — an exact copy of this file; a unit test keeps them equal).
--   2. Manual: Supabase dashboard -> SQL Editor -> paste this whole file -> Run.
--
-- What we store: ONE row per account with the same wallet JSON the app keeps on the device
-- (card ids, card-open months, ticked free money, point balances, settings). No names, no spending,
-- no location, no analytics. The email address lives only in Supabase Auth (auth.users), which needs it
-- to send verification / reset emails. Passwords are stored by Supabase Auth as bcrypt hashes only.

-- 1) The table ---------------------------------------------------------------------------------------
create table if not exists public.wallets (
  -- The account this wallet belongs to. Deleting the auth user deletes the wallet (on delete cascade).
  user_id    uuid primary key references auth.users (id) on delete cascade,
  -- The wallet JSON (plus "_ts": per-field change times used to merge devices).
  data       jsonb not null default '{}'::jsonb,
  -- Set by the server on every write (trigger below); clients use it to detect changes from other devices.
  updated_at timestamptz not null default now()
);

-- Guard rails: must be a JSON object and stay small (a real wallet is a few KB).
alter table public.wallets drop constraint if exists wallets_data_is_object;
alter table public.wallets add constraint wallets_data_is_object check (jsonb_typeof(data) = 'object');
alter table public.wallets drop constraint if exists wallets_data_size;
alter table public.wallets add constraint wallets_data_size check (pg_column_size(data) <= 262144);

comment on table public.wallets is 'Laabh: one synced wallet per account. Only the owner can read or write it (RLS).';

-- 2) Row-level security: every query only ever sees the caller's own row --------------------------------
alter table public.wallets enable row level security;

drop policy if exists "wallets: read own"   on public.wallets;
drop policy if exists "wallets: insert own" on public.wallets;
drop policy if exists "wallets: update own" on public.wallets;
drop policy if exists "wallets: delete own" on public.wallets;
drop policy if exists "wallets: require 2FA when enabled" on public.wallets;

-- (select auth.uid()) is evaluated once per query (faster than calling auth.uid() per row).
create policy "wallets: read own"   on public.wallets for select to authenticated using ((select auth.uid()) = user_id);
create policy "wallets: insert own" on public.wallets for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "wallets: update own" on public.wallets for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "wallets: delete own" on public.wallets for delete to authenticated using ((select auth.uid()) = user_id);

-- Optional 2FA: if the account has a verified authenticator app, the session must have passed it (aal2).
-- RESTRICTIVE = this must hold in addition to the policies above.
create policy "wallets: require 2FA when enabled" on public.wallets as restrictive for all to authenticated
  using (
    array[(select auth.jwt() ->> 'aal')] <@ (
      select case when count(id) > 0 then array['aal2'] else array['aal1', 'aal2'] end
      from auth.mfa_factors where user_id = (select auth.uid()) and status = 'verified'
    )
  )
  with check (
    array[(select auth.jwt() ->> 'aal')] <@ (
      select case when count(id) > 0 then array['aal2'] else array['aal1', 'aal2'] end
      from auth.mfa_factors where user_id = (select auth.uid()) and status = 'verified'
    )
  );

-- 3) Grants: signed-in users only; anonymous visitors get nothing -------------------------------------
revoke all on table public.wallets from anon;
revoke all on table public.wallets from public;
grant select, insert, update, delete on table public.wallets to authenticated;

-- 4) updated_at is always the server's clock (clients cannot fake it) -----------------------------------
create or replace function public.wallets_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists wallets_set_updated_at on public.wallets;
create trigger wallets_set_updated_at
  before insert or update on public.wallets
  for each row execute function public.wallets_set_updated_at();

-- 5) "Delete my account & data" ------------------------------------------------------------------------
-- Runs with the owner's rights (security definer) so it may delete from auth.users, but only ever the
-- caller's own user (auth.uid()). The wallet row goes with it (cascade); we also delete it explicitly.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  delete from public.wallets where user_id = uid;
  delete from auth.users where id = uid;
end;
$$;

comment on function public.delete_my_account() is 'Laabh: deletes the calling user''s wallet row and their auth account.';

revoke all on function public.delete_my_account() from public;
revoke all on function public.delete_my_account() from anon;
grant execute on function public.delete_my_account() to authenticated;
-- In-app feedback ("Can't find your card?", "Report a mistake") without sending people to GitHub.
-- Write-only: anyone may insert a short anonymous message; nobody can read via the API.
-- The owner reads rows in the Supabase dashboard (Table editor). No email, IP or user id is stored.
create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('missing-card', 'missing-store', 'data-error', 'other')),
  message text not null check (char_length(message) between 1 and 1000),
  context text check (context is null or char_length(context) <= 200),
  created_at timestamptz not null default now()
);

alter table public.feedback enable row level security;

revoke all on public.feedback from public, anon, authenticated;
grant insert (kind, message, context) on public.feedback to anon, authenticated;

drop policy if exists "anyone can send feedback" on public.feedback;
create policy "anyone can send feedback" on public.feedback
  for insert to anon, authenticated
  with check (char_length(message) between 1 and 1000);

-- Global flood guard: protects the free database from spam bursts.
create or replace function public.feedback_flood_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.feedback where created_at > now() - interval '1 hour') >= 300 then
    raise exception 'Too many messages right now. Please try again later.' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists feedback_flood_guard on public.feedback;
create trigger feedback_flood_guard before insert on public.feedback
  for each row execute function public.feedback_flood_guard();

revoke execute on function public.feedback_flood_guard() from public, anon, authenticated;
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
-- Admins create/revoke card-watch bot tokens from the app. The raw token is shown once and
-- only its SHA-256 is stored; paste it into the GitHub secret PERKPILOT_BOT_TOKEN.
create or replace function public.admin_create_bot_token(p_label text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_token text;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  v_token := 'ppbot_' || encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.bot_tokens (token_hash, label)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), left(coalesce(nullif(trim(p_label), ''), 'card watch'), 60));
  return v_token;
end $$;
revoke execute on function public.admin_create_bot_token(text) from public, anon;
grant execute on function public.admin_create_bot_token(text) to authenticated;

create or replace function public.admin_list_bot_tokens()
returns table (id text, label text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query select left(t.token_hash, 8), t.label, t.created_at from public.bot_tokens t order by t.created_at;
end $$;
revoke execute on function public.admin_list_bot_tokens() from public, anon;
grant execute on function public.admin_list_bot_tokens() to authenticated;

create or replace function public.admin_revoke_bot_token(p_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if char_length(p_id) < 8 then raise exception 'bad id' using errcode = '22023'; end if;
  delete from public.bot_tokens where token_hash like p_id || '%';
end $$;
revoke execute on function public.admin_revoke_bot_token(text) from public, anon;
grant execute on function public.admin_revoke_bot_token(text) to authenticated;
-- Publish can trigger either a Cloudflare Pages deploy hook or a GitHub Actions repository_dispatch.
-- GitHub token: fine-grained PAT limited to the one repo, permission "Contents: Read and write"
-- (required by the dispatches API). Stored write-only; nobody can read it back through the API.
create or replace function public.admin_set_github_publish(p_repo text, p_token text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_repo !~ '^[A-Za-z0-9-]{1,39}/[A-Za-z0-9._-]{1,100}$' then
    raise exception 'Repo must look like owner/name.' using errcode = '22023';
  end if;
  if p_token !~ '^github_pat_[A-Za-z0-9_]{20,255}$' then
    raise exception 'Use a fine-grained GitHub token (starts with github_pat_).' using errcode = '22023';
  end if;
  insert into public.app_settings (key, value) values ('github_repo', p_repo), ('github_token', p_token)
  on conflict (key) do update set value = excluded.value, updated_at = now();
end $$;
revoke execute on function public.admin_set_github_publish(text, text) from public, anon;
grant execute on function public.admin_set_github_publish(text, text) to authenticated;

create or replace function public.admin_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'deployHookSet', exists (select 1 from public.app_settings where key = 'deploy_hook'),
    'githubPublishSet', exists (select 1 from public.app_settings where key = 'github_token'),
    'githubRepo', (select value from public.app_settings where key = 'github_repo'),
    'lastPublishAt', (select updated_at from public.app_settings where key = 'last_publish'),
    'openProposals', (select count(*) from public.proposals where status = 'open'),
    'newFeedback', (select count(*) from public.feedback where status = 'new'),
    'drafts', (select count(*) from public.catalog_items where status = 'draft'),
    'lastRunAt', (select max(started_at) from public.watch_runs));
end $$;

create or replace function public.admin_publish()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_url text; v_repo text; v_token text; v_req bigint; v_last timestamptz;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select updated_at into v_last from public.app_settings where key = 'last_publish';
  if v_last is not null and v_last > now() - interval '2 minutes' then
    raise exception 'Published a moment ago. Wait 2 minutes.' using errcode = 'P0001';
  end if;
  select value into v_repo from public.app_settings where key = 'github_repo';
  select value into v_token from public.app_settings where key = 'github_token';
  select value into v_url from public.app_settings where key = 'deploy_hook';
  if v_repo is not null and v_token is not null then
    select net.http_post(
      url := 'https://api.github.com/repos/' || v_repo || '/dispatches',
      body := '{"event_type":"publish"}'::jsonb,
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || v_token,
        'Accept', 'application/vnd.github+json',
        'X-GitHub-Api-Version', '2022-11-28',
        'User-Agent', 'PerkPilot-Admin',
        'Content-Type', 'application/json')) into v_req;
  elsif v_url is not null then
    select net.http_post(url := v_url, body := '{}'::jsonb) into v_req;
  else
    raise exception 'Set up publishing in Admin → Settings first.' using errcode = 'P0002';
  end if;
  insert into public.app_settings (key, value) values ('last_publish', auth.uid()::text)
  on conflict (key) do update set value = excluded.value, updated_at = now();
  return jsonb_build_object('request', v_req);
end $$;

-- ===== 20261209000700_fix_wallet_2fa_policy =====
-- Fix: the restrictive 2FA policy read auth.mfa_factors directly, which signed-in users may not read, so every
-- wallet request failed with 403 "permission denied". The check now runs in a small security-definer function.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.session_meets_mfa()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select array[(select auth.jwt() ->> 'aal')] <@ (
    select case when count(id) > 0 then array['aal2'] else array['aal1', 'aal2'] end
    from auth.mfa_factors
    where user_id = (select auth.uid()) and status = 'verified'
  )
$$;
revoke all on function private.session_meets_mfa() from public, anon;
grant execute on function private.session_meets_mfa() to authenticated;

drop policy if exists "wallets: require 2FA when enabled" on public.wallets;
create policy "wallets: require 2FA when enabled" on public.wallets as restrictive for all to authenticated
  using ((select private.session_meets_mfa()))
  with check ((select private.session_meets_mfa()));
