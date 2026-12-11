-- Palama weekly cost budget migration (USD)
-- ============================================================
-- Shared weekly monetary budget: $0.50 USD per account, used by BOTH
-- Palama Browser and Palama Co-Worker. Cheap models last longer; expensive
-- models exhaust faster. Token counts are telemetry only and never used for
-- enforcement.
--
-- Concurrency: reserve_budget() locks the account's weekly state row with
-- SELECT ... FOR UPDATE, so two concurrent tasks can never spend the same
-- remaining balance (reserve before the provider call, settle after).
--
-- Security model:
--   * The authoritative budget (weekly_budget_state.budget_usd) and all usage
--     totals live ONLY in these tables. There is NO client-readable budget or
--     usage table: RLS is enabled and EVERY privilege is revoked from PUBLIC,
--     anon and authenticated. Clients learn their status exclusively through
--     the server-side RPC path (service role) exposed by /api/usage/quota.
--   * Nothing here writes budget_usd: only direct admin SQL (or a future
--     dedicated admin script) may change the budget. The RPCs insert the
--     default 0.50 and never expose a budget parameter to any caller.
--   * The platform must NOT store the budget in platform_config (readable by
--     anon/authenticated per SUPABASE_SECURITY_HARDENING.sql).
--
-- Run in the Supabase SQL Editor as the postgres/service owner. Idempotent.
-- ============================================================

begin;

-- ── 1. Tables ────────────────────────────────────────────────────────────────

create table if not exists public.weekly_budget_state (
  user_id       text primary key,
  week_start    timestamptz not null default (date_trunc('week', now() at time zone 'utc') at time zone 'utc'),
  budget_usd    numeric(12,6) not null default 0.50,
  used_usd      numeric(12,6) not null default 0,
  reserved_usd  numeric(12,6) not null default 0,
  updated_at    timestamptz not null default now(),
  constraint weekly_budget_state_budget_chk check (budget_usd > 0),
  constraint weekly_budget_state_used_chk    check (used_usd >= 0),
  constraint weekly_budget_state_reserved_chk check (reserved_usd >= 0)
);

create table if not exists public.budget_reservations (
  request_id        text primary key,
  user_id           text not null,
  week_start        timestamptz not null,
  model             text,
  app               text,
  reserve_usd       numeric(12,6) not null,
  used_tokens       bigint not null default 0,
  prompt_tokens     bigint not null default 0,
  completion_tokens bigint not null default 0,
  settled           boolean not null default false,
  created_at        timestamptz not null default now()
);

create index if not exists budget_reservations_user_week_idx
  on public.budget_reservations (user_id, week_start);

-- Unsettled reservations are swept after 15 minutes; settled rows are kept as
-- an audit trail for reconciliation.
create index if not exists budget_reservations_stale_idx
  on public.budget_reservations (settled, created_at);

comment on table public.weekly_budget_state is
  'Authoritative weekly cost budget per account ($0.50 USD). Budget and usage are only writable by service_role RPCs and direct admin SQL; never client-readable.';
comment on table public.budget_reservations is
  'Atomic pre-flight holds: reserve expected cost before the provider call, settle with the actual cost after. Tokens stored here are telemetry only.';

-- ── 2. Stale reservation expiry (used by all RPCs) ──────────────────────────

-- Reservations older than 15 minutes are charged at their reserved amount and
-- released, so a crashed worker can never leak a hold. `for update skip locked`
-- keeps this safe against an in-flight settle_budget() for the same request.
create or replace function public.expire_stale_budget_reservations(p_user_id text default null)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row   record;
  v_count integer := 0;
begin
  for v_row in
    select r.request_id, r.user_id, r.week_start, r.reserve_usd
      from public.budget_reservations r
     where r.settled = false
       and r.created_at < now() - interval '15 minutes'
       and (p_user_id is null or r.user_id = p_user_id)
     order by r.created_at
       for update skip locked
  loop
    update public.budget_reservations
       set settled = true
     where request_id = v_row.request_id;

    -- Only the matching week's state row absorbs the expired hold.
    update public.weekly_budget_state s
       set reserved_usd = greatest(s.reserved_usd - v_row.reserve_usd, 0),
           used_usd     = least(s.used_usd + v_row.reserve_usd, s.budget_usd),
           updated_at   = now()
     where s.user_id = v_row.user_id
       and s.week_start = v_row.week_start;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

comment on function public.expire_stale_budget_reservations(text) is
  'Returns unsettled holds older than 15 minutes (charging them at the reserved amount) so reservations cannot leak.';

-- ── 3. Reserve (atomic pre-flight) ──────────────────────────────────────────

-- Locks the weekly state row so concurrent requests serialize on the balance.
create or replace function public.reserve_budget(
  p_user_id     text,
  p_amount      numeric,
  p_request_id  text,
  p_model       text   default null,
  p_app         text   default 'palama-cowork',
  p_week_start  timestamptz default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_request_week timestamptz := date_trunc('week', coalesce(p_week_start, now()) at time zone 'utc') at time zone 'utc';
  v_week         timestamptz;
  v_budget       numeric(12,6) := 0.50;
  v_used         numeric(12,6) := 0;
  v_reserved     numeric(12,6) := 0;
  v_amount       numeric(12,6) := round(greatest(coalesce(p_amount, 0), 0), 6);
  v_allowed      boolean := false;
  v_status       text := 'ok';
begin
  if p_user_id is null or btrim(p_user_id) = '' then
    raise exception 'reserve_budget: p_user_id is required';
  end if;
  if p_request_id is null or btrim(p_request_id) = '' then
    raise exception 'reserve_budget: p_request_id is required';
  end if;

  -- Idempotency: a retried request id must never reserve twice.
  if exists (select 1 from public.budget_reservations where request_id = p_request_id) then
    select s.week_start, s.budget_usd, s.used_usd, s.reserved_usd
      into v_week, v_budget, v_used, v_reserved
      from public.weekly_budget_state s
     where s.user_id = p_user_id;
    v_status := 'duplicate_request';
    return jsonb_build_object(
      'allowed', false,
      'status', v_status,
      'used_usd', coalesce(v_used, 0),
      'reserved_usd', coalesce(v_reserved, 0),
      'remaining_usd', greatest(coalesce(v_budget, 0.50) - coalesce(v_used, 0) - coalesce(v_reserved, 0), 0),
      'budget_usd', coalesce(v_budget, 0.50),
      'week_start', to_char(coalesce(v_week, v_request_week) at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'resets_at', to_char((coalesce(v_week, v_request_week) + interval '7 days') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'used_tokens', 0
    );
  end if;

  perform public.expire_stale_budget_reservations(p_user_id);

  insert into public.weekly_budget_state (user_id, week_start, budget_usd)
  values (p_user_id, v_request_week, 0.50)
  on conflict (user_id) do nothing;

  select s.week_start, s.budget_usd, s.used_usd, s.reserved_usd
    into v_week, v_budget, v_used, v_reserved
    from public.weekly_budget_state s
   where s.user_id = p_user_id
     for update;

  -- Week rollover (UTC Monday): close last week's holds without charging them
  -- to this week, then start the new week at zero.
  if v_week <> v_request_week then
    update public.budget_reservations
       set settled = true
     where user_id = p_user_id
       and week_start = v_week
       and settled = false;

    update public.weekly_budget_state
       set week_start = v_request_week,
           used_usd = 0,
           reserved_usd = 0,
           updated_at = now()
     where user_id = p_user_id;

    v_week := v_request_week;
    v_used := 0;
    v_reserved := 0;
  end if;

  -- A zero amount would let unlimited concurrent requests pass the gate.
  if v_amount <= 0 then
    v_amount := 0.0001;
  end if;

  if v_used + v_reserved + v_amount <= v_budget then
    insert into public.budget_reservations
      (request_id, user_id, week_start, model, app, reserve_usd)
    values (
      p_request_id,
      p_user_id,
      v_week,
      nullif(btrim(coalesce(p_model, '')), ''),
      case when p_app in ('palama-cowork', 'palama-browser') then p_app else 'palama-cowork' end,
      v_amount
    );
    update public.weekly_budget_state
       set reserved_usd = reserved_usd + v_amount,
           updated_at = now()
     where user_id = p_user_id;

    v_reserved := v_reserved + v_amount;
    v_allowed := true;
  else
    v_status := 'budget_exceeded';
  end if;

  return jsonb_build_object(
    'allowed', v_allowed,
    'status', v_status,
    'used_usd', v_used,
    'reserved_usd', v_reserved,
    'remaining_usd', greatest(v_budget - v_used - v_reserved, 0),
    'budget_usd', v_budget,
    'week_start', to_char(v_week at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'resets_at', to_char((v_week + interval '7 days') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'used_tokens', (
      select coalesce(sum(prompt_tokens + completion_tokens), 0)::bigint
        from public.budget_reservations
       where user_id = p_user_id and week_start = v_week
    )
  );
end;
$$;

comment on function public.reserve_budget(text,numeric,text,text,text,timestamptz) is
  'Atomically reserves expected cost before a provider call. Locks the weekly state row; concurrent requests cannot both spend the same balance.';

-- ── 4. Settle (charge actual cost, release the hold) ────────────────────────

create or replace function public.settle_budget(
  p_request_id   text,
  p_actual_usd   numeric,
  p_prompt       bigint default 0,
  p_completion   bigint default 0,
  p_model        text   default null,
  p_app          text   default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_rec           public.budget_reservations%rowtype;
  v_actual        numeric(12,6) := round(greatest(coalesce(p_actual_usd, 0), 0), 6);
  v_budget        numeric(12,6);
  v_used          numeric(12,6);
  v_reserved      numeric(12,6);
  v_new_reserved  numeric(12,6);
  v_charge        numeric(12,6) := 0;
begin
  if p_request_id is null or btrim(p_request_id) = '' then
    raise exception 'settle_budget: p_request_id is required';
  end if;

  select * into v_rec
    from public.budget_reservations
   where request_id = p_request_id
     for update;

  if not found then
    return jsonb_build_object('status', 'missing', 'charged_usd', 0);
  end if;
  if v_rec.settled then
    return jsonb_build_object('status', 'already_settled', 'charged_usd', 0);
  end if;

  update public.budget_reservations
     set settled = true,
         prompt_tokens     = greatest(coalesce(p_prompt, 0), 0),
         completion_tokens = greatest(coalesce(p_completion, 0), 0),
         used_tokens       = greatest(coalesce(p_prompt, 0), 0) + greatest(coalesce(p_completion, 0), 0),
         model = coalesce(nullif(btrim(coalesce(p_model, '')), ''), model),
         app   = coalesce(nullif(btrim(coalesce(p_app, '')), ''), app)
   where request_id = p_request_id;

  select s.budget_usd, s.used_usd, s.reserved_usd
    into v_budget, v_used, v_reserved
    from public.weekly_budget_state s
   where s.user_id = v_rec.user_id
     and s.week_start = v_rec.week_start
     for update;

  if found then
    -- Release the hold and record the TRUE actual cost. The actual may exceed
    -- the reserve when a reply is longer than the conservative estimate; that
    -- overrun is recorded honestly (used_usd may exceed budget_usd by a few
    -- cents) and immediately blocks all further reservations for the week.
    -- remaining_cost_usd is still floored at zero for the public contract.
    v_new_reserved := greatest(v_reserved - v_rec.reserve_usd, 0);
    v_charge := v_actual;

    update public.weekly_budget_state
       set reserved_usd = v_new_reserved,
           used_usd     = v_used + v_charge,
           updated_at   = now()
     where user_id = v_rec.user_id
       and week_start = v_rec.week_start;
  end if;

  return jsonb_build_object(
    'status', 'settled',
    'charged_usd', v_charge,
    'actual_usd', v_actual,
    'over_budget', v_budget is not null and v_charge > 0 and (v_used + v_charge) > v_budget
  );
end;
$$;

comment on function public.settle_budget(text,numeric,bigint,bigint,text,text) is
  'Settles a reservation exactly once: releases the hold and charges the actual cost. Overruns are recorded and block further reservations.';

-- ── 5. Status (GET /api/usage/quota contract) ───────────────────────────────

create or replace function public.weekly_budget_status(p_user_id text, p_week_start timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_week     timestamptz := date_trunc('week', coalesce(p_week_start, now()) at time zone 'utc') at time zone 'utc';
  v_stored_week timestamptz;
  v_budget   numeric(12,6) := 0.50;
  v_used     numeric(12,6) := 0;
  v_reserved numeric(12,6) := 0;
  v_tokens   bigint := 0;
  v_pct      numeric(8,2);
begin
  if p_user_id is null or btrim(p_user_id) = '' then
    raise exception 'weekly_budget_status: p_user_id is required';
  end if;

  perform public.expire_stale_budget_reservations(p_user_id);

  insert into public.weekly_budget_state (user_id, week_start, budget_usd)
  values (p_user_id, v_week, 0.50)
  on conflict (user_id) do nothing;

  select s.budget_usd, s.used_usd, s.reserved_usd, s.week_start
    into v_budget, v_used, v_reserved, v_stored_week
    from public.weekly_budget_state s
   where s.user_id = p_user_id
     for update;

  if v_stored_week <> v_week then
    update public.budget_reservations
       set settled = true
     where user_id = p_user_id
       and week_start = v_stored_week
       and settled = false;

    update public.weekly_budget_state
       set week_start = v_week,
           used_usd = 0,
           reserved_usd = 0,
           updated_at = now()
     where user_id = p_user_id;

    v_used := 0;
    v_reserved := 0;
  end if;

  select coalesce(sum(prompt_tokens + completion_tokens), 0)::bigint
    into v_tokens
    from public.budget_reservations
   where user_id = p_user_id
     and week_start = v_week;

  v_pct := least(round((v_used + v_reserved) / v_budget * 100, 2), 100);

  return jsonb_build_object(
    'quota_type', 'cost',
    'currency', 'USD',
    'weekly_budget_usd', v_budget,
    'used_cost_usd', v_used,
    'reserved_cost_usd', v_reserved,
    'remaining_cost_usd', greatest(v_budget - v_used - v_reserved, 0),
    'used_percent', v_pct,
    'remaining_percent', greatest(100 - v_pct, 0),
    'is_exceeded', (v_used + v_reserved) >= v_budget,
    'unknown', false,
    'week_start', to_char(v_week at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'resets_at', to_char((v_week + interval '7 days') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'used_tokens', v_tokens,
    'total_quota', 0,
    'remaining_tokens', null::text
  );
end;
$$;

comment on function public.weekly_budget_status(text, timestamptz) is
  'Returns the cost-quota contract (USD week window, UTC Monday). used_percent is computed from (used + reserved) / budget.';

-- ── 6. Lock down tables and functions ───────────────────────────────────────

alter table public.weekly_budget_state enable row level security;
alter table public.budget_reservations enable row level security;

-- No policies exist on purpose: with RLS enabled and these revocations,
-- only the service role (server-side RPC calls) can read or write budget data.
revoke all on table public.weekly_budget_state from public, anon, authenticated;
revoke all on table public.budget_reservations from public, anon, authenticated;
grant all on table public.weekly_budget_state to service_role;
grant all on table public.budget_reservations to service_role;

revoke all on function public.expire_stale_budget_reservations(text) from public, anon, authenticated;
revoke all on function public.reserve_budget(text,numeric,text,text,text,timestamptz) from public, anon, authenticated;
revoke all on function public.settle_budget(text,numeric,bigint,bigint,text,text) from public, anon, authenticated;
revoke all on function public.weekly_budget_status(text, timestamptz) from public, anon, authenticated;

grant execute on function public.expire_stale_budget_reservations(text) to service_role;
grant execute on function public.reserve_budget(text,numeric,text,text,text,timestamptz) to service_role;
grant execute on function public.settle_budget(text,numeric,bigint,bigint,text,text) to service_role;
grant execute on function public.weekly_budget_status(text, timestamptz) to service_role;

commit;
