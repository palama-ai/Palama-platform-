-- Palama subscriptions and billing-provider migration
-- ============================================================
-- Adds the paid-plan layer on top of WEEKLY_BUDGET_SQL.sql:
--
--   * plan_catalog      – one row per plan with the weekly USD allowance that
--                         reserve_budget()/weekly_budget_status() enforce.
--                         Mirrored from src/lib/plans.ts by sync_plan_catalog().
--   * user_subscriptions – Freemius subscriptions/licenses, bound to a Supabase
--                         user when possible. Billing state only; never holds
--                         the authoritative allowance (plan_catalog does).
--   * billing_events     – idempotency log for Freemius webhooks.
--
-- Security model (same as the budget tables):
--   * RLS is enabled and EVERY privilege is revoked from PUBLIC, anon and
--     authenticated. Only the service role (server routes) can read/write.
--   * Clients learn their plan exclusively through /api/billing/status and
--     /api/usage/quota, both server-side.
--   * reserve_budget() and weekly_budget_status() compute the allowance from
--     plan_catalog, so a stale user_subscriptions row can never grant more
--     budget than the catalog allows, and an unpaid account falls back to the
--     Access allowance.
--
-- Run in the Supabase SQL Editor as the postgres/service owner. Idempotent.
-- ============================================================

begin;

-- ── 1. Plan catalog ──────────────────────────────────────────────────────────

create table if not exists public.plan_catalog (
  plan_key           text primary key,
  name               text not null,
  weekly_budget_usd  numeric(12,6) not null default 0.50,
  -- {"monthly":"123456","quarterly":"123457"} — Freemius plan ids per billing cycle.
  freemius_plan_ids  jsonb not null default '{}'::jsonb,
  -- {"monthly":"pri_...","annual":"pri_..."} — Paddle price ids.
  paddle_price_ids   jsonb not null default '{}'::jsonb,
  is_paid            boolean not null default false,
  sort_order         integer not null default 0,
  updated_at         timestamptz not null default now(),
  constraint plan_catalog_budget_chk check (weekly_budget_usd > 0)
);

-- Seed mirrors src/lib/plans.ts: Access 1×, Flow 6×, Prime 18× of $0.50/week.
insert into public.plan_catalog (plan_key, name, weekly_budget_usd, freemius_plan_ids, is_paid, sort_order)
values
  ('access', 'Palama Access', 0.500000, '{}'::jsonb, false, 10),
  ('flow',   'Palama Flow',   3.000000, '{}'::jsonb, true,  20),
  ('prime',  'Palama Prime',  9.000000, '{}'::jsonb, true,  30)
on conflict (plan_key) do nothing;

comment on table public.plan_catalog is
  'Plan → weekly USD allowance. The ONLY source reserve_budget() enforces; kept in sync from src/lib/plans.ts by sync_plan_catalog().';

-- ── 2. Subscriptions / entitlements ─────────────────────────────────────────

create table if not exists public.user_subscriptions (
  subscription_id        text primary key,
  user_id                text,                 -- Supabase auth uid, null until bound
  billing_provider       text not null default 'freemius',
  freemius_user_id       bigint,
  freemius_license_id    bigint,
  freemius_plan_id       text,
  paddle_customer_id     text,
  paddle_subscription_id text,
  paddle_price_id        text,
  provider_event_at      timestamptz,
  plan_key               text not null default 'access',
  email                  text,
  cycle                  text,                 -- monthly | quarterly | annual | lifetime
  status                 text not null default 'active',
  amount_usd             numeric(12,2),
  currency               text default 'USD',
  current_period_end     timestamptz,
  cancel_at_period_end   boolean not null default false,
  raw                    jsonb,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  constraint user_subscriptions_status_chk check (
    status in ('pending', 'active', 'trialing', 'past_due', 'cancelled', 'expired', 'refunded', 'failed')
  )
);

create index if not exists user_subscriptions_user_idx
  on public.user_subscriptions (user_id, status, updated_at desc);
create index if not exists user_subscriptions_email_idx
  on public.user_subscriptions (lower(email));
create index if not exists user_subscriptions_plan_idx
  on public.user_subscriptions (freemius_plan_id);
create unique index if not exists user_subscriptions_paddle_subscription_idx
  on public.user_subscriptions (paddle_subscription_id)
  where paddle_subscription_id is not null;

comment on table public.user_subscriptions is
  'Provider-neutral subscription state (Freemius or Paddle), bound to a Supabase uid when the buyer can be identified. Billing metadata only — the allowance always comes from plan_catalog.';

-- ── 3. Webhook idempotency log ──────────────────────────────────────────────

create table if not exists public.billing_events (
  event_id     text primary key,
  type         text,
  received_at  timestamptz not null default now(),
  processed    boolean not null default false,
  error        text,
  payload      jsonb
);

comment on table public.billing_events is
  'One row per provider webhook event id; the primary key makes redelivery idempotent.';

-- ── 4. Effective weekly allowance for a user ────────────────────────────────

-- The single place that answers "how much may this account spend this week?".
-- An active/trialing/past-due subscription wins; otherwise Access.
create or replace function public.effective_plan_weekly_budget(p_user_id text)
returns numeric
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (
      select c.weekly_budget_usd
        from public.user_subscriptions s
        join public.plan_catalog c on c.plan_key = s.plan_key
       where s.user_id = p_user_id
         and s.status in ('active', 'trialing', 'past_due')
         and (s.current_period_end is null or s.current_period_end > now())
       order by s.updated_at desc
       limit 1
    ),
    (select c.weekly_budget_usd from public.plan_catalog c where c.plan_key = 'access'),
    0.500000::numeric
  );
$$;

comment on function public.effective_plan_weekly_budget(text) is
  'Weekly USD allowance from the newest active subscription plan, else the Access catalog row, else 0.50.';

-- ── 5. Entitlement read contract (GET /api/billing/status) ──────────────────

create or replace function public.user_entitlement(p_user_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_sub     record;
  v_name    text;
  v_is_paid boolean;
  v_budget  numeric(12,6);
begin
  if p_user_id is null or btrim(p_user_id) = '' then
    raise exception 'user_entitlement: p_user_id is required';
  end if;

  select *
    into v_sub
    from public.user_subscriptions s
   where s.user_id = p_user_id
     and s.status in ('active', 'trialing', 'past_due')
     and (s.current_period_end is null or s.current_period_end > now())
   order by s.updated_at desc
   limit 1;

  if found then
    select name, is_paid, weekly_budget_usd
      into v_name, v_is_paid, v_budget
      from public.plan_catalog
     where plan_key = v_sub.plan_key;

    return jsonb_build_object(
      'plan_key',          v_sub.plan_key,
      'plan_name',         coalesce(v_name, v_sub.plan_key),
      'is_paid',           coalesce(v_is_paid, false),
      'weekly_budget_usd', coalesce(v_budget, public.effective_plan_weekly_budget(p_user_id)),
      'status',            v_sub.status,
      'subscription_id',   v_sub.subscription_id,
      'current_period_end', v_sub.current_period_end,
      'cancel_at_period_end', v_sub.cancel_at_period_end,
      'cycle',             v_sub.cycle,
      'amount_usd',        v_sub.amount_usd,
      'currency',          v_sub.currency
    );
  end if;

  select name, is_paid, weekly_budget_usd
    into v_name, v_is_paid, v_budget
    from public.plan_catalog
   where plan_key = 'access';

  return jsonb_build_object(
    'plan_key',          'access',
    'plan_name',         coalesce(v_name, 'Palama Access'),
    'is_paid',           false,
    'weekly_budget_usd', coalesce(v_budget, 0.500000),
    'status',            'none',
    'subscription_id',   null,
    'current_period_end', null,
    'cancel_at_period_end', false,
    'cycle',             null,
    'amount_usd',        null,
    'currency',          'USD'
  );
end;
$$;

comment on function public.user_entitlement(text) is
  'Resolved plan for an account: newest active subscription plan, else Access (status "none").';

-- ── 6. Catalog sync (server route → database) ───────────────────────────────

create or replace function public.sync_plan_catalog(p_plans jsonb)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_item jsonb;
begin
  if p_plans is null or jsonb_typeof(p_plans) <> 'array' then
    raise exception 'sync_plan_catalog: p_plans must be a JSON array';
  end if;

  for v_item in select * from jsonb_array_elements(p_plans)
  loop
    if coalesce(v_item->>'plan_key', '') = '' then
      continue;
    end if;

    insert into public.plan_catalog
      (plan_key, name, weekly_budget_usd, freemius_plan_ids, paddle_price_ids, is_paid, sort_order)
    values (
      v_item->>'plan_key',
      coalesce(nullif(v_item->>'name', ''), v_item->>'plan_key'),
      greatest(coalesce((v_item->>'weekly_budget_usd')::numeric, 0.50), 0.000001),
      coalesce(v_item->'freemius_plan_ids', '{}'::jsonb),
      coalesce(v_item->'paddle_price_ids', '{}'::jsonb),
      coalesce((v_item->>'is_paid')::boolean, false),
      coalesce((v_item->>'sort_order')::integer, 0)
    )
    on conflict (plan_key) do update
      set name = excluded.name,
          weekly_budget_usd = excluded.weekly_budget_usd,
          freemius_plan_ids = excluded.freemius_plan_ids,
          paddle_price_ids = excluded.paddle_price_ids,
          is_paid = excluded.is_paid,
          sort_order = excluded.sort_order,
          updated_at = now();
  end loop;

  return true;
end;
$$;

comment on function public.sync_plan_catalog(jsonb) is
  'Upserts the plan catalog from the application (src/lib/plans.ts). Service role only.';

-- ── 7. Plan-aware reserve ───────────────────────────────────────────────────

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
  v_budget       numeric(12,6);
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

  -- The plan allowance is resolved here, never supplied by the caller.
  v_budget := public.effective_plan_weekly_budget(p_user_id);

  -- Idempotency: a retried request id must never reserve twice.
  if exists (select 1 from public.budget_reservations where request_id = p_request_id) then
    select s.week_start, s.used_usd, s.reserved_usd
      into v_week, v_used, v_reserved
      from public.weekly_budget_state s
     where s.user_id = p_user_id;
    v_status := 'duplicate_request';
    return jsonb_build_object(
      'allowed', false,
      'status', v_status,
      'used_usd', coalesce(v_used, 0),
      'reserved_usd', coalesce(v_reserved, 0),
      'remaining_usd', greatest(v_budget - coalesce(v_used, 0) - coalesce(v_reserved, 0), 0),
      'budget_usd', v_budget,
      'week_start', to_char(coalesce(v_week, v_request_week) at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'resets_at', to_char((coalesce(v_week, v_request_week) + interval '7 days') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'used_tokens', 0
    );
  end if;

  perform public.expire_stale_budget_reservations(p_user_id);

  insert into public.weekly_budget_state (user_id, week_start, budget_usd)
  values (p_user_id, v_request_week, v_budget)
  on conflict (user_id) do nothing;

  select s.week_start, s.used_usd, s.reserved_usd
    into v_week, v_used, v_reserved
    from public.weekly_budget_state s
   where s.user_id = p_user_id
     for update;

  -- Keep the stored column aligned with the live plan so admin SQL views and
  -- settle_budget()'s over_budget flag stay truthful after an upgrade/downgrade.
  update public.weekly_budget_state
     set budget_usd = v_budget,
         updated_at = now()
   where user_id = p_user_id
     and budget_usd is distinct from v_budget;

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
           budget_usd = v_budget,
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
  'Atomically reserves expected cost against the plan allowance resolved from plan_catalog. Locks the weekly state row.';

-- ── 8. Plan-aware status ────────────────────────────────────────────────────

create or replace function public.weekly_budget_status(p_user_id text, p_week_start timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_week     timestamptz := date_trunc('week', coalesce(p_week_start, now()) at time zone 'utc') at time zone 'utc';
  v_stored_week timestamptz;
  v_budget   numeric(12,6);
  v_used     numeric(12,6) := 0;
  v_reserved numeric(12,6) := 0;
  v_tokens   bigint := 0;
  v_pct      numeric(8,2);
begin
  if p_user_id is null or btrim(p_user_id) = '' then
    raise exception 'weekly_budget_status: p_user_id is required';
  end if;

  v_budget := public.effective_plan_weekly_budget(p_user_id);

  perform public.expire_stale_budget_reservations(p_user_id);

  insert into public.weekly_budget_state (user_id, week_start, budget_usd)
  values (p_user_id, v_week, v_budget)
  on conflict (user_id) do nothing;

  select s.used_usd, s.reserved_usd, s.week_start
    into v_used, v_reserved, v_stored_week
    from public.weekly_budget_state s
   where s.user_id = p_user_id
     for update;

  update public.weekly_budget_state
     set budget_usd = v_budget,
         updated_at = now()
   where user_id = p_user_id
     and budget_usd is distinct from v_budget;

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
           budget_usd = v_budget,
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
    'remaining_tokens', null::text,
    'plan', public.user_entitlement(p_user_id)
  );
end;
$$;

comment on function public.weekly_budget_status(text, timestamptz) is
  'Cost-quota contract (USD week window, UTC Monday) plus the resolved plan from plan_catalog.';

-- ── 9. Settle: over_budget compares against the live plan allowance ─────────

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

  v_budget := public.effective_plan_weekly_budget(v_rec.user_id);

  select s.used_usd, s.reserved_usd
    into v_used, v_reserved
    from public.weekly_budget_state s
   where s.user_id = v_rec.user_id
     and s.week_start = v_rec.week_start
     for update;

  if found then
    -- Release the hold and record the TRUE actual cost. The actual may exceed
    -- the reserve when a reply is longer than the conservative estimate; that
    -- overrun is recorded honestly and immediately blocks further reservations
    -- for the week. remaining_cost_usd is still floored at zero for the public
    -- contract.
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
  'Settles a reservation exactly once against the live plan allowance. Overruns are recorded and block further reservations.';

-- ── 10. Lock down ───────────────────────────────────────────────────────────

alter table public.plan_catalog enable row level security;
alter table public.user_subscriptions enable row level security;
alter table public.billing_events enable row level security;

revoke all on table public.plan_catalog from public, anon, authenticated;
revoke all on table public.user_subscriptions from public, anon, authenticated;
revoke all on table public.billing_events from public, anon, authenticated;
grant all on table public.plan_catalog to service_role;
grant all on table public.user_subscriptions to service_role;
grant all on table public.billing_events to service_role;

revoke all on function public.effective_plan_weekly_budget(text) from public, anon, authenticated;
revoke all on function public.user_entitlement(text) from public, anon, authenticated;
revoke all on function public.sync_plan_catalog(jsonb) from public, anon, authenticated;

grant execute on function public.effective_plan_weekly_budget(text) to service_role;
grant execute on function public.user_entitlement(text) to service_role;
grant execute on function public.sync_plan_catalog(jsonb) to service_role;

revoke all on function public.reserve_budget(text,numeric,text,text,text,timestamptz) from public, anon, authenticated;
revoke all on function public.settle_budget(text,numeric,bigint,bigint,text,text) from public, anon, authenticated;
revoke all on function public.weekly_budget_status(text, timestamptz) from public, anon, authenticated;

grant execute on function public.reserve_budget(text,numeric,text,text,text,timestamptz) to service_role;
grant execute on function public.settle_budget(text,numeric,bigint,bigint,text,text) to service_role;
grant execute on function public.weekly_budget_status(text, timestamptz) to service_role;

commit;
