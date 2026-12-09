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
