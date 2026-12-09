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
