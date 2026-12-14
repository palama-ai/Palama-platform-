begin;
create table if not exists public.safety_events (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('input','output','report')),
 reason text not null check(length(reason) between 1 and 120),
 details text check(length(details)<=2000),
 created_at timestamptz not null default now(),
 decision text check(decision in ('dismiss','suspend','restore')),
 reviewer uuid, reviewed_at timestamptz,
 check(kind='report' or details is null)
);
create index if not exists safety_events_recent on public.safety_events(created_at desc);
create index if not exists safety_events_user on public.safety_events(user_id,created_at desc);
create table if not exists public.safety_holds (
 user_id uuid primary key references auth.users(id) on delete cascade,
 event_id uuid not null references public.safety_events(id),
 created_at timestamptz not null default now()
);
create table if not exists public.safety_reviews (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.safety_events(id) on delete cascade,
 reviewer uuid not null, decision text not null, created_at timestamptz not null default now()
);
alter table public.safety_events enable row level security;
alter table public.safety_holds enable row level security;
alter table public.safety_reviews enable row level security;
revoke all on public.safety_events,public.safety_holds,public.safety_reviews from public,anon,authenticated;
grant select,insert,update,delete on public.safety_events,public.safety_holds,public.safety_reviews to service_role;

create or replace function public.review_safety_event(p_id uuid,p_actor uuid,p_action text)
returns boolean language plpgsql security invoker set search_path=public,pg_temp as $$
declare ev public.safety_events%rowtype;
begin
 select * into ev from public.safety_events where id=p_id for update;
 if not found or p_action not in ('dismiss','suspend','restore') then return false; end if;
 if p_action='restore' then
   delete from public.safety_holds where user_id=ev.user_id and event_id=p_id;
   if not found then return false; end if;
 elsif ev.decision is not null then return false;
 elsif p_action='suspend' then
   -- A reporter must never become the subject of their own report.
   if ev.kind<>'input' or ev.user_id=p_actor then return false; end if;
   insert into public.safety_holds(user_id,event_id) values(ev.user_id,p_id) on conflict do nothing;
   if not found then return false; end if;
 end if;
 update public.safety_events set reviewer=p_actor,decision=p_action,reviewed_at=now() where id=p_id;
 insert into public.safety_reviews(event_id,reviewer,decision) values(p_id,p_actor,p_action);
 return true;
end $$;
revoke all on function public.review_safety_event(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.review_safety_event(uuid,uuid,text) to service_role;
commit;
