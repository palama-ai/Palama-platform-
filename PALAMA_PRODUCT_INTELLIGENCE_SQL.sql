-- Palama Product Intelligence
-- Additive Supabase migration for task analytics, model usage, feedback, and alerts.
-- Apply in Supabase SQL Editor as postgres/service owner. No historical events are fabricated.

begin;

create table if not exists public.product_analytics_tasks (
  product_key text not null default 'palama-cowork',
  task_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id text,
  agent_version text,
  model text,
  execution_mode text,
  status text not null default 'running',
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  steps_executed integer not null default 0 check (steps_executed >= 0),
  tool_calls integer not null default 0 check (tool_calls >= 0),
  retry_count integer not null default 0 check (retry_count >= 0),
  human_intervention boolean not null default false,
  error_code text,
  error_category text,
  updated_at timestamptz not null default now(),
  primary key (product_key, task_id),
  constraint product_analytics_tasks_status_chk check (
    status in ('pending', 'running', 'waiting', 'complete', 'cancelled', 'error', 'blocked', 'not_verified', 'partial_failure')
  )
);

create index if not exists product_analytics_tasks_user_time_idx
  on public.product_analytics_tasks (user_id, created_at desc);
create index if not exists product_analytics_tasks_product_time_idx
  on public.product_analytics_tasks (product_key, created_at desc);
create index if not exists product_analytics_tasks_status_time_idx
  on public.product_analytics_tasks (product_key, status, created_at desc);
create index if not exists product_analytics_tasks_session_idx
  on public.product_analytics_tasks (session_id) where session_id is not null;

create table if not exists public.product_analytics_events (
  event_id uuid primary key,
  product_key text not null,
  task_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id text,
  event_name text not null,
  stage_name text,
  stage_started_at timestamptz,
  stage_ended_at timestamptz,
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  status text,
  retry_count integer not null default 0 check (retry_count >= 0),
  error_code text,
  error_category text,
  model text,
  tool_name text,
  properties jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  foreign key (product_key, task_id)
    references public.product_analytics_tasks(product_key, task_id) on delete cascade
);

create index if not exists product_analytics_events_user_time_idx
  on public.product_analytics_events (user_id, created_at desc);
create index if not exists product_analytics_events_task_time_idx
  on public.product_analytics_events (task_id, created_at);
create index if not exists product_analytics_events_session_idx
  on public.product_analytics_events (session_id) where session_id is not null;
create index if not exists product_analytics_events_name_time_idx
  on public.product_analytics_events (event_name, created_at desc);
create index if not exists product_analytics_events_stage_time_idx
  on public.product_analytics_events (stage_name, created_at desc) where stage_name is not null;

create table if not exists public.product_model_usage (
  request_id text primary key,
  product_key text not null default 'palama-cowork',
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id text,
  session_id text,
  provider text not null default 'unknown',
  model text not null default '',
  input_tokens bigint not null default 0 check (input_tokens >= 0),
  output_tokens bigint not null default 0 check (output_tokens >= 0),
  cached_tokens bigint not null default 0 check (cached_tokens >= 0),
  reasoning_tokens bigint not null default 0 check (reasoning_tokens >= 0),
  latency_ms integer check (latency_ms is null or latency_ms >= 0),
  status text not null check (status in ('success', 'error')),
  cost_usd numeric(14,8) not null default 0 check (cost_usd >= 0),
  cost_basis text not null check (cost_basis in ('provider_reported', 'pricing_registry', 'openrouter_catalog', 'environment_override', 'fallback_estimate', 'fixed_estimate', 'none')),
  created_at timestamptz not null default now()
);

create index if not exists product_model_usage_user_time_idx
  on public.product_model_usage (user_id, created_at desc);
create index if not exists product_model_usage_task_time_idx
  on public.product_model_usage (task_id, created_at desc) where task_id is not null;
create index if not exists product_model_usage_session_idx
  on public.product_model_usage (session_id) where session_id is not null;
create index if not exists product_model_usage_model_time_idx
  on public.product_model_usage (model, created_at desc);
create index if not exists product_model_usage_product_time_idx
  on public.product_model_usage (product_key, created_at desc);

create table if not exists public.product_model_pricing (
  id bigint generated always as identity primary key,
  provider text not null,
  model text not null,
  input_usd_per_million numeric(18,8) not null check (input_usd_per_million >= 0),
  output_usd_per_million numeric(18,8) not null check (output_usd_per_million >= 0),
  cached_input_usd_per_million numeric(18,8) check (cached_input_usd_per_million is null or cached_input_usd_per_million >= 0),
  effective_from timestamptz not null,
  effective_to timestamptz,
  source text not null default 'admin',
  created_at timestamptz not null default now(),
  constraint product_model_pricing_dates_chk check (effective_to is null or effective_to > effective_from),
  constraint product_model_pricing_version_key unique (provider, model, effective_from)
);
create index if not exists product_model_pricing_lookup_idx
  on public.product_model_pricing (lower(model), effective_from desc, effective_to);

create table if not exists public.product_feedback (
  id uuid primary key default gen_random_uuid(),
  product_key text not null default 'palama-cowork',
  user_id uuid references auth.users(id) on delete set null,
  task_id text,
  source text not null default 'in_app' check (source in ('in_app', 'manual')),
  rating smallint check (rating is null or rating between 1 and 5),
  category text not null default 'general',
  message text not null default '',
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  contacted boolean not null default false,
  internal_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists product_feedback_status_time_idx
  on public.product_feedback (status, created_at desc);
create index if not exists product_feedback_user_time_idx
  on public.product_feedback (user_id, created_at desc) where user_id is not null;
create index if not exists product_feedback_task_idx
  on public.product_feedback (task_id) where task_id is not null;

create table if not exists public.product_analytics_user_flags (
  product_key text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  is_internal boolean not null default false,
  reason text not null default '',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (product_key, user_id)
);
create index if not exists product_analytics_user_flags_internal_idx
  on public.product_analytics_user_flags (product_key, is_internal, updated_at desc);

create table if not exists public.product_analytics_alert_settings (
  setting_key text primary key,
  title text not null,
  metric text not null,
  operator text not null check (operator in ('gt', 'gte', 'lt', 'lte')),
  threshold numeric(14,6) not null,
  severity text not null check (severity in ('low', 'moderate', 'high', 'critical')),
  window_minutes integer not null default 60 check (window_minutes between 5 and 10080),
  cooldown_minutes integer not null default 60 check (cooldown_minutes between 5 and 43200),
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.product_analytics_alert_settings
  (setting_key, title, metric, operator, threshold, severity, window_minutes, cooldown_minutes)
values
  ('task_failure_rate', 'Task failure rate is high', 'failure_rate', 'gt', 0.25, 'high', 60, 60),
  ('task_success_rate', 'Task success rate is low', 'success_rate', 'lt', 0.85, 'high', 60, 60),
  ('task_timeout_rate', 'Task timeout rate is high', 'timeout_rate', 'gt', 0.10, 'moderate', 60, 60),
  ('cost_per_task', 'AI cost per task is high', 'cost_per_task', 'gt', 0.10, 'moderate', 1440, 240),
  ('model_provider_error_rate', 'Model provider error rate is high', 'model_error_rate', 'gt', 0.10, 'high', 60, 60),
  ('activation_rate', 'Activation rate is low', 'activation_rate', 'lt', 0.20, 'moderate', 10080, 1440),
  ('inactive_users', 'Inactive user count is high', 'inactive_users', 'gt', 100, 'moderate', 10080, 1440),
  ('payment_failures', 'Payment failures detected', 'payment_failures', 'gt', 0, 'high', 1440, 240)
on conflict (setting_key) do nothing;

create table if not exists public.product_analytics_alerts (
  id uuid primary key default gen_random_uuid(),
  product_key text not null default 'palama-cowork',
  setting_key text references public.product_analytics_alert_settings(setting_key) on delete set null,
  dedupe_key text not null unique,
  title text not null,
  severity text not null check (severity in ('low', 'moderate', 'high', 'critical')),
  metric text not null,
  observed_value numeric(14,6),
  threshold numeric(14,6),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  acknowledged_by uuid references auth.users(id) on delete set null
);
create index if not exists product_analytics_alerts_time_idx
  on public.product_analytics_alerts (created_at desc);
create index if not exists product_analytics_alerts_open_idx
  on public.product_analytics_alerts (severity, created_at desc) where acknowledged_at is null;

create table if not exists public.product_analytics_admin_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  resource text not null default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists product_analytics_admin_audit_time_idx
  on public.product_analytics_admin_audit (created_at desc);
create index if not exists product_analytics_admin_audit_actor_idx
  on public.product_analytics_admin_audit (actor_id, created_at desc);

-- Only the server's service role can read/write analytics or pricing rows.
do $$
declare t text;
begin
  foreach t in array array[
    'product_analytics_tasks', 'product_analytics_events', 'product_model_usage', 'product_analytics_user_flags',
    'product_model_pricing', 'product_feedback', 'product_analytics_alert_settings',
    'product_analytics_alerts', 'product_analytics_admin_audit'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
  end loop;
end $$;
grant usage, select on sequence public.product_model_pricing_id_seq to service_role;

create or replace function public.record_product_analytics_event(p_event jsonb)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event_id uuid := (p_event->>'event_id')::uuid;
  v_product text := left(coalesce(p_event->>'product_key', 'palama-cowork'), 64);
  v_task text := left(coalesce(p_event->>'task_id', ''), 128);
  v_user uuid := (p_event->>'user_id')::uuid;
  v_session text := nullif(left(coalesce(p_event->>'session_id', ''), 160), '');
  v_event_name text := left(coalesce(p_event->>'event_name', ''), 64);
  v_status text := nullif(left(coalesce(p_event->>'status', ''), 32), '');
  v_created timestamptz := coalesce((p_event->>'created_at')::timestamptz, now());
  v_inserted integer;
begin
  if v_product !~ '^[a-z0-9][a-z0-9_-]{0,63}$' or v_task !~ '^[A-Za-z0-9_-]{1,128}$'
     or v_event_name !~ '^[a-z0-9_]{1,64}$' or v_user is null then
    raise exception 'invalid analytics event identity';
  end if;
  if v_status is not null and v_status not in ('pending','running','waiting','complete','cancelled','error','blocked','not_verified','partial_failure') then
    raise exception 'invalid analytics task status';
  end if;

  insert into public.product_analytics_tasks (
    product_key, task_id, user_id, session_id, agent_version, model, execution_mode,
    status, created_at, started_at, completed_at, duration_ms, steps_executed,
    tool_calls, retry_count, human_intervention, error_code, error_category, updated_at
  ) values (
    v_product, v_task, v_user, v_session,
    nullif(left(coalesce(p_event->>'agent_version',''), 80), ''),
    nullif(left(coalesce(p_event->>'model',''), 160), ''),
    nullif(left(coalesce(p_event->>'execution_mode',''), 40), ''),
    coalesce(v_status, 'running'),
    coalesce((p_event->>'task_created_at')::timestamptz, v_created),
    nullif(p_event->>'started_at','')::timestamptz,
    nullif(p_event->>'completed_at','')::timestamptz,
    greatest(0, coalesce((p_event->>'duration_ms')::integer, 0)),
    greatest(0, coalesce((p_event->>'steps_executed')::integer, 0)),
    greatest(0, coalesce((p_event->>'tool_calls')::integer, 0)),
    greatest(0, coalesce((p_event->>'retry_count')::integer, 0)),
    coalesce((p_event->>'human_intervention')::boolean, false),
    nullif(left(coalesce(p_event->>'error_code',''), 100), ''),
    nullif(left(coalesce(p_event->>'error_category',''), 100), ''),
    now()
  )
  on conflict (product_key, task_id) do update set
    session_id = coalesce(excluded.session_id, product_analytics_tasks.session_id),
    agent_version = coalesce(excluded.agent_version, product_analytics_tasks.agent_version),
    model = coalesce(excluded.model, product_analytics_tasks.model),
    execution_mode = coalesce(excluded.execution_mode, product_analytics_tasks.execution_mode),
    status = case
      when product_analytics_tasks.status in ('complete','cancelled','error','blocked','not_verified','partial_failure') then product_analytics_tasks.status
      when excluded.status in ('complete','cancelled','error','blocked','not_verified','partial_failure') then excluded.status
      else excluded.status
    end,
    started_at = coalesce(product_analytics_tasks.started_at, excluded.started_at),
    completed_at = case
      when product_analytics_tasks.status in ('complete','cancelled','error','blocked','not_verified','partial_failure') then product_analytics_tasks.completed_at
      else coalesce(excluded.completed_at, product_analytics_tasks.completed_at)
    end,
    duration_ms = case
      when product_analytics_tasks.status in ('complete','cancelled','error','blocked','not_verified','partial_failure') then product_analytics_tasks.duration_ms
      else coalesce(excluded.duration_ms, product_analytics_tasks.duration_ms)
    end,
    steps_executed = greatest(product_analytics_tasks.steps_executed, excluded.steps_executed),
    tool_calls = greatest(product_analytics_tasks.tool_calls, excluded.tool_calls),
    retry_count = greatest(product_analytics_tasks.retry_count, excluded.retry_count),
    human_intervention = product_analytics_tasks.human_intervention or excluded.human_intervention,
    error_code = coalesce(product_analytics_tasks.error_code, excluded.error_code),
    error_category = coalesce(product_analytics_tasks.error_category, excluded.error_category),
    updated_at = now()
  where product_analytics_tasks.user_id = excluded.user_id;

  if not found then
    raise exception 'analytics task user mismatch';
  end if;

  insert into public.product_analytics_events (
    event_id, product_key, task_id, user_id, session_id, event_name, stage_name,
    stage_started_at, stage_ended_at, duration_ms, status, retry_count,
    error_code, error_category, model, tool_name, properties, created_at
  ) values (
    v_event_id, v_product, v_task, v_user, v_session, v_event_name,
    nullif(left(coalesce(p_event->>'stage_name',''), 80), ''),
    nullif(p_event->>'stage_started_at','')::timestamptz,
    nullif(p_event->>'stage_ended_at','')::timestamptz,
    nullif(p_event->>'duration_ms','')::integer,
    v_status, greatest(0, coalesce((p_event->>'retry_count')::integer, 0)),
    nullif(left(coalesce(p_event->>'error_code',''), 100), ''),
    nullif(left(coalesce(p_event->>'error_category',''), 100), ''),
    nullif(left(coalesce(p_event->>'model',''), 160), ''),
    nullif(left(coalesce(p_event->>'tool_name',''), 80), ''),
    case when jsonb_typeof(p_event->'properties') = 'object' then p_event->'properties' else '{}'::jsonb end,
    v_created
  ) on conflict (event_id) do nothing;
  get diagnostics v_inserted = row_count;
  return v_inserted > 0;
end;
$$;
revoke all on function public.record_product_analytics_event(jsonb) from public, anon, authenticated;
grant execute on function public.record_product_analytics_event(jsonb) to service_role;

commit;

create or replace function public.product_intelligence_report(
  p_from timestamptz,
  p_to timestamptz,
  p_product text default 'palama-cowork',
  p_plan text default null
)
returns jsonb
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
with
registered as (
  select u.id, u.created_at
  from auth.users u
  where (p_plan is null or coalesce((
       select s.plan_key from public.user_subscriptions s
       where s.user_id = u.id::text
         and s.status in ('active','trialing','past_due')
         and (s.current_period_end is null or s.current_period_end > p_to)
       order by s.updated_at desc limit 1
     ), 'access') = p_plan)
    and not exists (select 1 from public.product_analytics_user_flags f
      where f.product_key = p_product and f.user_id = u.id and f.is_internal)
),
tasks as (
  select t.*
  from public.product_analytics_tasks t
  where t.product_key = p_product
    and t.created_at >= p_from and t.created_at < p_to
    and (p_plan is null or coalesce((
       select s.plan_key from public.user_subscriptions s
       where s.user_id = t.user_id::text
         and s.status in ('active','trialing','past_due')
         and (s.current_period_end is null or s.current_period_end > p_to)
       order by s.updated_at desc limit 1
     ), 'access') = p_plan)
    and not exists (select 1 from public.product_analytics_user_flags f
      where f.product_key = p_product and f.user_id = t.user_id and f.is_internal)
),
activity as (
  select t.user_id, t.created_at
  from public.product_analytics_tasks t
  where t.product_key = p_product and t.created_at < p_to
    and (p_plan is null or coalesce((
       select s.plan_key from public.user_subscriptions s
       where s.user_id = t.user_id::text
         and s.status in ('active','trialing','past_due')
         and (s.current_period_end is null or s.current_period_end > p_to)
       order by s.updated_at desc limit 1
     ), 'access') = p_plan)
    and not exists (select 1 from public.product_analytics_user_flags f
      where f.product_key = p_product and f.user_id = t.user_id and f.is_internal)
),
instrumentation as (
  select min(t.created_at) as started_at
  from public.product_analytics_tasks t
  where t.product_key = p_product
    and not exists (select 1 from public.product_analytics_user_flags f
      where f.product_key = p_product and f.user_id = t.user_id and f.is_internal)
),
eligible_users as (
  select r.id, r.created_at,
    exists (
      select 1 from public.product_analytics_tasks t
      where t.product_key = p_product and t.user_id = r.id
        and t.status = 'complete' and t.completed_at >= r.created_at
        and t.completed_at < r.created_at + interval '7 days'
    ) as activated,
    exists (
      select 1 from activity a where a.user_id = r.id
        and a.created_at >= date_trunc('day', r.created_at) + interval '1 day'
        and a.created_at < date_trunc('day', r.created_at) + interval '2 days'
    ) as retained_d1,
    exists (
      select 1 from activity a where a.user_id = r.id
        and a.created_at >= date_trunc('day', r.created_at) + interval '7 days'
        and a.created_at < date_trunc('day', r.created_at) + interval '8 days'
    ) as retained_d7,
    exists (
      select 1 from activity a where a.user_id = r.id
        and a.created_at >= date_trunc('day', r.created_at) + interval '30 days'
        and a.created_at < date_trunc('day', r.created_at) + interval '31 days'
    ) as retained_d30
  from registered r
  where r.created_at >= p_from and r.created_at < p_to
    and r.created_at >= (select started_at from instrumentation)
),
cost_rows as (
  select m.*
  from public.product_model_usage m
  where m.product_key = p_product and m.created_at >= p_from and m.created_at < p_to
    and (p_plan is null or coalesce((
       select s.plan_key from public.user_subscriptions s
       where s.user_id = m.user_id::text
         and s.status in ('active','trialing','past_due')
         and (s.current_period_end is null or s.current_period_end > p_to)
       order by s.updated_at desc limit 1
     ), 'access') = p_plan)
    and not exists (select 1 from public.product_analytics_user_flags f
      where f.product_key = p_product and f.user_id = m.user_id and f.is_internal)
),
stage_rows as (
  select e.*, t.agent_version
  from public.product_analytics_events e
  join public.product_analytics_tasks t on t.product_key = e.product_key and t.task_id = e.task_id
  where e.product_key = p_product and e.event_name = 'stage_completed'
    and e.created_at >= p_from and e.created_at < p_to
    and (p_plan is null or coalesce((
       select s.plan_key from public.user_subscriptions s
       where s.user_id = e.user_id::text
         and s.status in ('active','trialing','past_due')
         and (s.current_period_end is null or s.current_period_end > p_to)
       order by s.updated_at desc limit 1
     ), 'access') = p_plan)
    and not exists (select 1 from public.product_analytics_user_flags f
      where f.product_key = p_product and f.user_id = e.user_id and f.is_internal)
),
days as (
  select generate_series(date_trunc('day', p_from), date_trunc('day', p_to - interval '1 microsecond'), interval '1 day') as day
),
cohorts as (
  select coalesce(jsonb_agg(jsonb_build_object(
    'month', g.cohort_month,
    'registered_users', g.registered_users,
    'd1_eligible', g.d1_eligible,
    'd1_retained', g.d1_retained,
    'd1_retention', case when g.d1_eligible > 0 then g.d1_retained::numeric / g.d1_eligible else null end,
    'd7_eligible', g.d7_eligible,
    'd7_retained', g.d7_retained,
    'd7_retention', case when g.d7_eligible > 0 then g.d7_retained::numeric / g.d7_eligible else null end,
    'd30_eligible', g.d30_eligible,
    'd30_retained', g.d30_retained,
    'd30_retention', case when g.d30_eligible > 0 then g.d30_retained::numeric / g.d30_eligible else null end
  ) order by g.cohort_month), '[]'::jsonb) as rows
  from (
    select date_trunc('month', u.created_at)::date as cohort_month,
      count(*) as registered_users,
      count(*) filter (where u.created_at <= p_to - interval '2 days') as d1_eligible,
      count(*) filter (where u.created_at <= p_to - interval '2 days' and u.retained_d1) as d1_retained,
      count(*) filter (where u.created_at <= p_to - interval '8 days') as d7_eligible,
      count(*) filter (where u.created_at <= p_to - interval '8 days' and u.retained_d7) as d7_retained,
      count(*) filter (where u.created_at <= p_to - interval '31 days') as d30_eligible,
      count(*) filter (where u.created_at <= p_to - interval '31 days' and u.retained_d30) as d30_retained
    from eligible_users u
    group by date_trunc('month', u.created_at)::date
  ) g
),
daily as (
  select jsonb_agg(jsonb_build_object(
    'date', d.day,
    'new_users', (select count(*) from registered r where r.created_at >= d.day and r.created_at < d.day + interval '1 day'),
    'active_users', (select count(distinct a.user_id) from activity a where a.created_at >= d.day and a.created_at < d.day + interval '1 day'),
    'tasks', (select count(*) from tasks t where t.created_at >= d.day and t.created_at < d.day + interval '1 day'),
    'completed', (select count(*) from tasks t where t.created_at >= d.day and t.created_at < d.day + interval '1 day' and t.status = 'complete'),
    'failed', (select count(*) from tasks t where t.created_at >= d.day and t.created_at < d.day + interval '1 day' and t.status in ('error','blocked','not_verified','partial_failure')),
    'cost_usd', (select coalesce(sum(c.cost_usd),0) from cost_rows c where c.created_at >= d.day and c.created_at < d.day + interval '1 day')
  ) order by d.day) as rows from days d
),
stage_summary as (
  select coalesce(jsonb_agg(jsonb_build_object(
    'stage', x.stage_name, 'agent_version', coalesce(x.agent_version, 'unknown'), 'calls', x.calls, 'successes', x.successes, 'failures', x.failures,
    'success_rate', case when x.calls > 0 then x.successes::numeric / x.calls else null end,
    'average_duration_ms', x.average_duration_ms, 'p95_duration_ms', x.p95_duration_ms,
    'retries', x.retries
  ) order by x.stage_name), '[]'::jsonb) as rows
  from (
    select e.stage_name, e.agent_version, count(*) as calls,
      count(*) filter (where e.properties->>'stage_status' = 'success') as successes,
      count(*) filter (where e.properties->>'stage_status' = 'failure') as failures,
      avg(e.duration_ms)::numeric(14,2) as average_duration_ms,
      percentile_cont(0.95) within group (order by e.duration_ms) as p95_duration_ms,
      sum(coalesce((e.properties->>'stage_retry_count')::integer, 0)) as retries
    from stage_rows e
    group by e.stage_name, e.agent_version
  ) x
),
version_summary as (
  select coalesce(jsonb_agg(jsonb_build_object(
    'agent_version', x.agent_version, 'tasks', x.tasks, 'terminal_tasks', x.terminal_tasks,
    'completed_tasks', x.completed_tasks, 'failed_tasks', x.failed_tasks,
    'success_rate', case when x.terminal_tasks > 0 then x.completed_tasks::numeric / x.terminal_tasks else null end
  ) order by x.tasks desc), '[]'::jsonb) as rows
  from (
    select coalesce(agent_version, 'unknown') as agent_version, count(*) as tasks,
      count(*) filter (where status in ('complete','cancelled','error','blocked','not_verified','partial_failure')) as terminal_tasks,
      count(*) filter (where status = 'complete') as completed_tasks,
      count(*) filter (where status in ('error','blocked','not_verified','partial_failure')) as failed_tasks
    from tasks group by coalesce(agent_version, 'unknown')
  ) x
),
model_summary as (
  select coalesce(jsonb_agg(jsonb_build_object(
    'model', x.model, 'provider', x.provider, 'requests', x.requests,
    'successes', x.successes, 'failures', x.failures,
    'failure_rate', case when x.requests > 0 then x.failures::numeric / x.requests else null end,
    'input_tokens', x.input_tokens, 'output_tokens', x.output_tokens,
    'cached_tokens', x.cached_tokens, 'reasoning_tokens', x.reasoning_tokens,
    'cost_usd', x.cost_usd, 'estimated_cost_usd', x.estimated_cost_usd,
    'actual_cost_usd', x.actual_cost_usd, 'average_latency_ms', x.average_latency_ms
  ) order by x.cost_usd desc), '[]'::jsonb) as rows
  from (
    select coalesce(nullif(m.model,''),'unknown') as model, m.provider,
      count(*) as requests, count(*) filter (where m.status = 'success') as successes,
      count(*) filter (where m.status = 'error') as failures,
      sum(m.input_tokens) as input_tokens, sum(m.output_tokens) as output_tokens,
      sum(m.cached_tokens) as cached_tokens, sum(m.reasoning_tokens) as reasoning_tokens,
      sum(m.cost_usd)::numeric(14,6) as cost_usd,
      sum(m.cost_usd) filter (where m.cost_basis <> 'provider_reported')::numeric(14,6) as estimated_cost_usd,
      sum(m.cost_usd) filter (where m.cost_basis = 'provider_reported')::numeric(14,6) as actual_cost_usd,
      avg(m.latency_ms)::numeric(14,2) as average_latency_ms
    from cost_rows m
    group by coalesce(nullif(m.model,''),'unknown'), m.provider
  ) x
),
plan_cost_summary as (
  select coalesce(jsonb_agg(jsonb_build_object(
    'plan', x.plan_key, 'cost_usd', x.cost_usd, 'users', x.users, 'requests', x.requests
  ) order by x.cost_usd desc), '[]'::jsonb) as rows
  from (
    select coalesce(s.plan_key, 'access') as plan_key,
      sum(m.cost_usd)::numeric(14,6) as cost_usd,
      count(distinct m.user_id) as users,
      count(*) as requests
    from cost_rows m
    left join lateral (
      select us.plan_key from public.user_subscriptions us
      where us.user_id = m.user_id::text and us.status in ('active','trialing','past_due')
        and (us.current_period_end is null or us.current_period_end > p_to)
      order by us.updated_at desc limit 1
    ) s on true
    group by coalesce(s.plan_key, 'access')
  ) x
),
metrics as (
  select
    (select count(*) from tasks) as task_count,
    (select count(*) from tasks where status in ('complete','cancelled','error','blocked','not_verified','partial_failure')) as terminal_tasks,
    (select count(*) from tasks where status = 'complete') as completed_tasks,
    (select count(*) from tasks where status = 'cancelled') as cancelled_tasks,
    (select count(*) from tasks where status in ('error','blocked','not_verified','partial_failure')) as failed_tasks,
    (select count(*) filter (where retry_count > 0) from tasks) as tasks_with_retries,
    (select count(*) filter (where error_category = 'timeout') from tasks) as timed_out_tasks,
    (select count(*) filter (where human_intervention) from tasks) as human_intervention_tasks,
    (select coalesce(sum(steps_executed),0) from tasks) as total_steps,
    (select coalesce(sum(tool_calls),0) from tasks) as total_tool_calls,
    (select avg(duration_ms)::numeric(14,2) from tasks where duration_ms is not null and status in ('complete','cancelled','error','blocked','not_verified','partial_failure')) as average_duration_ms,
    (select percentile_cont(0.5) within group (order by duration_ms) from tasks where duration_ms is not null and status in ('complete','cancelled','error','blocked','not_verified','partial_failure')) as median_duration_ms,
    (select percentile_cont(0.95) within group (order by duration_ms) from tasks where duration_ms is not null and status in ('complete','cancelled','error','blocked','not_verified','partial_failure')) as p95_duration_ms,
    (select count(*) from registered where created_at < p_to) as registered_users,
    (select count(*) from registered where created_at >= p_from and created_at < p_to) as new_registrations,
    (select count(*) from eligible_users where created_at <= p_to - interval '7 days') as activation_eligible,
    (select count(*) from eligible_users where created_at <= p_to - interval '7 days' and activated) as activated_users,
    (select count(distinct user_id) from activity where created_at >= p_to - interval '1 day') as dau,
    (select count(distinct user_id) from activity where created_at >= p_to - interval '7 days') as wau,
    (select count(distinct user_id) from activity where created_at >= p_to - interval '30 days') as mau,
    (select count(distinct user_id) from tasks) as active_users_in_range,
    (select count(*) filter (where stage_name = 'recovery') from stage_rows) as recovery_calls,
    (select count(*) filter (where stage_name = 'recovery' and properties->>'stage_status' = 'success') from stage_rows) as successful_recovery_calls,
    (select count(*) filter (where status = 'error') from cost_rows) as model_errors,
    (select count(*) from cost_rows) as model_requests,
    (select count(*) from registered r where r.created_at < p_to
      and not exists (select 1 from activity a where a.user_id = r.id and a.created_at >= p_to - interval '30 days')) as inactive_users,
    (select coalesce(sum(cost_usd),0)::numeric(14,6) from cost_rows) as total_ai_cost_usd,
    (select count(distinct user_id) from cost_rows) as cost_users,
    (select count(*) from public.user_subscriptions s where s.status in ('active','trialing') and (s.current_period_end is null or s.current_period_end > p_to)
      and not exists (select 1 from public.product_analytics_user_flags f where f.product_key = p_product and f.user_id::text = s.user_id and f.is_internal)
      and (p_plan is null or s.plan_key = p_plan)) as active_subscriptions,
    (select count(distinct s.user_id) from public.user_subscriptions s where s.status in ('active','trialing') and s.plan_key <> 'access'
      and not exists (select 1 from public.product_analytics_user_flags f where f.product_key = p_product and f.user_id::text = s.user_id and f.is_internal)
      and (s.current_period_end is null or s.current_period_end > p_to)
      and (p_plan is null or s.plan_key = p_plan)) as paid_users,
    (select count(*) from public.user_subscriptions s where s.status in ('failed','past_due') and s.updated_at >= p_from and s.updated_at < p_to
      and not exists (select 1 from public.product_analytics_user_flags f where f.product_key = p_product and f.user_id::text = s.user_id and f.is_internal)
      and (p_plan is null or s.plan_key = p_plan)) as payment_failures
)
select jsonb_build_object(
  'summary', jsonb_build_object(
    'analytics_data_start', (select started_at from instrumentation),
    'registered_users', m.registered_users,
    'dau', case when (select started_at from instrumentation) <= p_to - interval '1 day' then m.dau else null end,
    'wau', case when (select started_at from instrumentation) <= p_to - interval '7 days' then m.wau else null end,
    'mau', case when (select started_at from instrumentation) <= p_to - interval '30 days' then m.mau else null end,
    'new_registrations', m.new_registrations,
    'inactive_users', case when (select started_at from instrumentation) <= p_to - interval '30 days' then m.inactive_users else null end,
    'activated_users', m.activated_users, 'activation_eligible', m.activation_eligible,
    'activation_rate', case when m.activation_eligible > 0 then m.activated_users::numeric / m.activation_eligible else null end,
    'task_count', m.task_count, 'terminal_tasks', m.terminal_tasks,
    'completed_tasks', m.completed_tasks, 'failed_tasks', m.failed_tasks, 'cancelled_tasks', m.cancelled_tasks,
    'success_rate', case when m.terminal_tasks > 0 then m.completed_tasks::numeric / m.terminal_tasks else null end,
    'failure_rate', case when m.terminal_tasks > 0 then m.failed_tasks::numeric / m.terminal_tasks else null end,
    'cancellation_rate', case when m.terminal_tasks > 0 then m.cancelled_tasks::numeric / m.terminal_tasks else null end,
    'timeout_rate', case when m.terminal_tasks > 0 then m.timed_out_tasks::numeric / m.terminal_tasks else null end,
    'retry_rate', case when m.task_count > 0 then m.tasks_with_retries::numeric / m.task_count else null end,
    'human_intervention_rate', case when m.task_count > 0 then m.human_intervention_tasks::numeric / m.task_count else null end,
    'steps_per_task', case when m.task_count > 0 then m.total_steps::numeric / m.task_count else null end,
    'tool_calls_per_task', case when m.task_count > 0 then m.total_tool_calls::numeric / m.task_count else null end,
    'tasks_per_active_user', case when m.active_users_in_range > 0 then m.task_count::numeric / m.active_users_in_range else null end,
    'recovery_success_rate', case when m.recovery_calls > 0 then m.successful_recovery_calls::numeric / m.recovery_calls else null end,
    'model_error_rate', case when m.model_requests > 0 then m.model_errors::numeric / m.model_requests else null end,
    'average_duration_ms', m.average_duration_ms, 'median_duration_ms', m.median_duration_ms, 'p95_duration_ms', m.p95_duration_ms,
    'retention_d1', case when (select count(*) from eligible_users where created_at <= p_to - interval '2 days') > 0
      then (select count(*) from eligible_users where created_at <= p_to - interval '2 days' and retained_d1)::numeric
        / (select count(*) from eligible_users where created_at <= p_to - interval '2 days') else null end,
    'retention_d7', case when (select count(*) from eligible_users where created_at <= p_to - interval '8 days') > 0
      then (select count(*) from eligible_users where created_at <= p_to - interval '8 days' and retained_d7)::numeric
        / (select count(*) from eligible_users where created_at <= p_to - interval '8 days') else null end,
    'retention_d30', case when (select count(*) from eligible_users where created_at <= p_to - interval '31 days') > 0
      then (select count(*) from eligible_users where created_at <= p_to - interval '31 days' and retained_d30)::numeric
        / (select count(*) from eligible_users where created_at <= p_to - interval '31 days') else null end,
    'total_ai_cost_usd', m.total_ai_cost_usd,
    'cost_per_task_usd', case when m.task_count > 0 then m.total_ai_cost_usd / m.task_count else null end,
    'cost_per_successful_task_usd', case when m.completed_tasks > 0 then m.total_ai_cost_usd / m.completed_tasks else null end,
    'cost_per_active_user_usd', case when m.active_users_in_range > 0 then m.total_ai_cost_usd / m.active_users_in_range else null end,
    'active_subscriptions', m.active_subscriptions, 'payment_failures', m.payment_failures
    , 'paid_users', m.paid_users,
    'subscription_conversion_rate', case when m.registered_users > 0 then m.paid_users::numeric / m.registered_users else null end,
    'subscription_churn_rate', null
  ),
  'daily', coalesce((select rows from daily), '[]'::jsonb),
  'cohorts', (select rows from cohorts),
  'stages', (select rows from stage_summary),
  'agent_versions', (select rows from version_summary),
  'models', (select rows from model_summary),
  'cost_by_plan', (select rows from plan_cost_summary)
)
from metrics m;
$$;
revoke all on function public.product_intelligence_report(timestamptz, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.product_intelligence_report(timestamptz, timestamptz, text, text) to service_role;

create or replace function public.product_intelligence_users(
  p_from timestamptz,
  p_to timestamptz,
  p_product text default 'palama-cowork',
  p_plan text default null,
  p_search text default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
with
subscriptions as (
  select distinct on (s.user_id) s.user_id, s.plan_key, s.status
  from public.user_subscriptions s
  where s.status in ('active','trialing','past_due')
    and (s.current_period_end is null or s.current_period_end > p_to)
  order by s.user_id, s.updated_at desc
),
instrumentation as (
  select min(t.created_at) as started_at
  from public.product_analytics_tasks t
  where t.product_key = p_product
),
filtered_users as (
  select u.id, u.email, u.created_at, coalesce(s.plan_key,'access') as plan_key, s.status as subscription_status,
    coalesce(f.is_internal, false) as analytics_excluded
  from auth.users u
  left join subscriptions s on s.user_id = u.id::text
  left join public.product_analytics_user_flags f on f.product_key = p_product and f.user_id = u.id
  where u.created_at < p_to
    and (p_plan is null or coalesce(s.plan_key,'access') = p_plan)
    and (p_search is null or p_search = '' or u.id::text ilike '%' || p_search || '%' or coalesce(u.email,'') ilike '%' || p_search || '%')
),
paged_users as (
  select * from filtered_users
  order by created_at desc
  limit greatest(1, least(100, p_limit))
  offset greatest(0, p_offset)
),
activity as (
  select t.user_id,
    count(*) as total_tasks,
    count(*) filter (where t.status = 'complete') as completed_tasks,
    count(*) filter (where t.status in ('error','blocked','not_verified','partial_failure')) as failed_tasks,
    count(*) filter (where t.status in ('complete','cancelled','error','blocked','not_verified','partial_failure')) as terminal_tasks,
    avg(t.duration_ms) filter (where t.status in ('complete','cancelled','error','blocked','not_verified','partial_failure'))::numeric(14,2) as average_duration_ms,
    max(t.created_at) as last_activity
  from public.product_analytics_tasks t
  where t.product_key = p_product and t.created_at >= p_from and t.created_at < p_to
  group by t.user_id
),
costs as (
  select m.user_id, sum(m.cost_usd)::numeric(14,6) as total_cost_usd
  from public.product_model_usage m
  where m.product_key = p_product and m.created_at >= p_from and m.created_at < p_to
  group by m.user_id
),
tool_rows as (
  select e.user_id, e.tool_name, count(*) as calls
  from public.product_analytics_events e
  where e.product_key = p_product and e.created_at >= p_from and e.created_at < p_to
    and e.tool_name is not null
  group by e.user_id, e.tool_name
),
feedback_counts as (
  select f.user_id, count(*) as feedback_count,
    count(*) filter (where f.status in ('open','in_progress')) as follow_up_count
  from public.product_feedback f
  where f.product_key = p_product and f.created_at >= p_from and f.created_at < p_to
  group by f.user_id
),
items as (
  select jsonb_build_object(
    'user_id', u.id,
    'email', u.email,
    'registered_at', u.created_at,
    'subscription_plan', u.plan_key,
    'subscription_status', u.subscription_status,
    'analytics_excluded', u.analytics_excluded,
    'activation_status', case
      when (select started_at from instrumentation) is null
        or u.created_at < (select started_at from instrumentation)
        or u.created_at > p_to - interval '7 days' then 'not_enough_data'
      when exists (
        select 1 from public.product_analytics_tasks t
        where t.product_key = p_product and t.user_id = u.id and t.status = 'complete'
          and t.completed_at >= u.created_at and t.completed_at < u.created_at + interval '7 days'
      ) then 'activated' else 'not_activated' end,
    'last_activity', a.last_activity,
    'total_tasks', coalesce(a.total_tasks,0),
    'successful_tasks', coalesce(a.completed_tasks,0),
    'failed_tasks', coalesce(a.failed_tasks,0),
    'success_rate', case when coalesce(a.terminal_tasks,0) > 0 then a.completed_tasks::numeric / a.terminal_tasks else null end,
    'average_duration_ms', a.average_duration_ms,
    'total_ai_cost_usd', coalesce(c.total_cost_usd,0),
    'cost_per_task_usd', case when coalesce(a.total_tasks,0) > 0 then coalesce(c.total_cost_usd,0) / a.total_tasks else null end,
    'most_used_tools', coalesce((
      select jsonb_agg(jsonb_build_object('tool', tr.tool_name, 'calls', tr.calls) order by tr.calls desc)
      from (select t.tool_name, t.calls from tool_rows t where t.user_id = u.id order by t.calls desc limit 5) tr
    ), '[]'::jsonb),
    'feedback_count', coalesce(f.feedback_count,0),
    'follow_up_count', coalesce(f.follow_up_count,0),
    'activity_timeline', coalesce((
      select jsonb_agg(jsonb_build_object(
        'created_at', x.created_at, 'event_name', x.event_name,
        'stage_name', x.stage_name, 'status', x.status
      ) order by x.created_at desc)
      from (
        select e.created_at, e.event_name, e.stage_name, e.status
        from public.product_analytics_events e
        where e.product_key = p_product and e.user_id = u.id
          and e.created_at >= p_from and e.created_at < p_to
        order by e.created_at desc limit 10
      ) x
    ), '[]'::jsonb)
  ) as value
  from paged_users u
  left join activity a on a.user_id = u.id
  left join costs c on c.user_id = u.id
  left join feedback_counts f on f.user_id = u.id
)
select jsonb_build_object(
  'total', (select count(*) from filtered_users),
  'items', coalesce((select jsonb_agg(value) from items), '[]'::jsonb)
);
$$;
revoke all on function public.product_intelligence_users(timestamptz, timestamptz, text, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.product_intelligence_users(timestamptz, timestamptz, text, text, text, integer, integer) to service_role;


drop function if exists public.product_intelligence_tasks(timestamptz, timestamptz, text, text, text, uuid, text, text, text, integer, integer, integer, integer);
drop function if exists public.product_intelligence_tasks(timestamptz, timestamptz, text, text, text, text, text, uuid, text, text, text, integer, integer, numeric, numeric, integer, integer);
create or replace function public.product_intelligence_tasks(
  p_from timestamptz,
  p_to timestamptz,
  p_product text default 'palama-cowork',
  p_plan text default null,
  p_status text default null,
  p_stage text default null,
  p_error_category text default null,
  p_user_id uuid default null,
  p_model text default null,
  p_agent_version text default null,
  p_search text default null,
  p_min_duration_ms integer default null,
  p_max_duration_ms integer default null,
  p_min_cost_usd numeric default null,
  p_max_cost_usd numeric default null,
  p_limit integer default 50,
  p_offset integer default 0,
  p_sort_by text default 'created_at',
  p_sort_direction text default 'desc'
)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
with task_costs as (
  select m.product_key, m.task_id, sum(m.cost_usd)::numeric(14,6) as cost_usd
  from public.product_model_usage m
  where m.created_at >= p_from and m.created_at < p_to
  group by m.product_key, m.task_id
),
filtered as (
  select t.*, coalesce(c.cost_usd, 0)::numeric(14,6) as attributed_cost_usd
  from public.product_analytics_tasks t
  left join task_costs c on c.product_key = t.product_key and c.task_id = t.task_id
  where t.product_key = p_product and t.created_at >= p_from and t.created_at < p_to
    and (p_plan is null or coalesce((
       select s.plan_key from public.user_subscriptions s
       where s.user_id = t.user_id::text
         and s.status in ('active','trialing','past_due')
         and (s.current_period_end is null or s.current_period_end > p_to)
       order by s.updated_at desc limit 1
     ), 'access') = p_plan)
     and not exists (select 1 from public.product_analytics_user_flags f
       where f.product_key = p_product and f.user_id = t.user_id and f.is_internal)
     and (p_stage is null or exists (
       select 1 from public.product_analytics_events e
       where e.product_key = t.product_key and e.task_id = t.task_id and e.stage_name = p_stage
     ))
     and (p_error_category is null or t.error_category = p_error_category)
    and (p_user_id is null or t.user_id = p_user_id)
    and (p_model is null or t.model = p_model)
    and (p_agent_version is null or t.agent_version = p_agent_version)
    and (p_min_duration_ms is null or t.duration_ms >= p_min_duration_ms)
    and (p_max_duration_ms is null or t.duration_ms <= p_max_duration_ms)
      and (p_min_cost_usd is null or coalesce(c.cost_usd, 0) >= p_min_cost_usd)
      and (p_max_cost_usd is null or coalesce(c.cost_usd, 0) <= p_max_cost_usd)
    and (
      p_status is null
      or (p_status = 'error' and t.status in ('error','blocked','not_verified','partial_failure'))
      or t.status = p_status
    )
    and (p_search is null or p_search = ''
      or t.task_id ilike '%' || p_search || '%'
      or t.user_id::text ilike '%' || p_search || '%')
),
page_rows as (
  select * from filtered order by
    case when p_sort_by = 'created_at' and p_sort_direction = 'asc' then created_at end asc nulls last,
    case when p_sort_by = 'created_at' and p_sort_direction = 'desc' then created_at end desc nulls last,
    case when p_sort_by = 'duration_ms' and p_sort_direction = 'asc' then duration_ms end asc nulls last,
    case when p_sort_by = 'duration_ms' and p_sort_direction = 'desc' then duration_ms end desc nulls last,
    case when p_sort_by = 'cost' and p_sort_direction = 'asc' then attributed_cost_usd end asc nulls last,
    case when p_sort_by = 'cost' and p_sort_direction = 'desc' then attributed_cost_usd end desc nulls last,
    case when p_sort_by = 'task_id' and p_sort_direction = 'asc' then task_id end asc nulls last,
    case when p_sort_by = 'task_id' and p_sort_direction = 'desc' then task_id end desc nulls last,
    created_at desc
  limit greatest(1, least(100, p_limit)) offset greatest(0, p_offset)
)
select jsonb_build_object(
  'total', (select count(*) from filtered),
  'items', coalesce((select jsonb_agg(to_jsonb(page_rows)) from page_rows), '[]'::jsonb)
);
$$;
revoke all on function public.product_intelligence_tasks(timestamptz, timestamptz, text, text, text, text, text, uuid, text, text, text, integer, integer, numeric, numeric, integer, integer, text, text) from public, anon, authenticated;
grant execute on function public.product_intelligence_tasks(timestamptz, timestamptz, text, text, text, text, text, uuid, text, text, text, integer, integer, numeric, numeric, integer, integer, text, text) to service_role;

create or replace function public.product_intelligence_model_usage(
  p_from timestamptz,
  p_to timestamptz,
  p_product text default 'palama-cowork',
  p_plan text default null,
  p_status text default null,
  p_user_id uuid default null,
  p_model text default null,
  p_search text default null,
  p_limit integer default 100,
  p_offset integer default 0
)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
with filtered as (
  select m.*
  from public.product_model_usage m
  where m.product_key = p_product and m.created_at >= p_from and m.created_at < p_to
    and (p_plan is null or coalesce((
       select s.plan_key from public.user_subscriptions s
       where s.user_id = m.user_id::text
         and s.status in ('active','trialing','past_due')
         and (s.current_period_end is null or s.current_period_end > p_to)
       order by s.updated_at desc limit 1
     ), 'access') = p_plan)
     and not exists (select 1 from public.product_analytics_user_flags f
       where f.product_key = p_product and f.user_id = m.user_id and f.is_internal)
    and (p_status is null or m.status = p_status)
    and (p_user_id is null or m.user_id = p_user_id)
    and (p_model is null or m.model = p_model)
    and (p_search is null or p_search = ''
      or m.request_id ilike '%' || p_search || '%'
      or coalesce(m.task_id,'') ilike '%' || p_search || '%'
      or m.user_id::text ilike '%' || p_search || '%')
),
page_rows as (
  select * from filtered order by created_at desc
  limit greatest(1, least(100, p_limit)) offset greatest(0, p_offset)
)
select jsonb_build_object(
  'total', (select count(*) from filtered),
  'items', coalesce((select jsonb_agg(to_jsonb(page_rows)) from page_rows), '[]'::jsonb)
);
$$;
revoke all on function public.product_intelligence_model_usage(timestamptz, timestamptz, text, text, text, uuid, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.product_intelligence_model_usage(timestamptz, timestamptz, text, text, text, uuid, text, text, integer, integer) to service_role;
