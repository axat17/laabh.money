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
