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
