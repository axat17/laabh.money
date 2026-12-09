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
