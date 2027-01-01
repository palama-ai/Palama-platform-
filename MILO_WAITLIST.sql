-- Run once in Supabase before enabling the production site.
-- This list does not create accounts or modify Co-Worker access.
begin;

create table if not exists public.milo_waitlist (
  email text primary key check (email = lower(btrim(email)) and length(email) between 5 and 254),
  name text not null check (length(btrim(name)) between 1 and 80),
  country text not null check (country ~ '^[A-Z]{2}$'),
  platform text not null check (platform in ('android', 'ios', 'ipados', 'other')),
  interest text check (interest in ('planning', 'study', 'work', 'family', 'other')),
  locale text not null check (locale in ('en', 'ar', 'es', 'zh', 'ja')),
  consent boolean not null check (consent),
  created_at timestamptz not null default now()
);
alter table public.milo_waitlist enable row level security;
revoke all on table public.milo_waitlist from public, anon, authenticated;
grant select, insert on table public.milo_waitlist to service_role;

create or replace function public.milo_waitlist_stats(since_at timestamptz)
returns table (total bigint, recent bigint)
language sql stable security invoker
set search_path = ''
as $$
  select count(*), count(*) filter (where created_at >= since_at)
  from public.milo_waitlist;
$$;
revoke all on function public.milo_waitlist_stats(timestamptz) from public, anon, authenticated;
grant execute on function public.milo_waitlist_stats(timestamptz) to service_role;

commit;
