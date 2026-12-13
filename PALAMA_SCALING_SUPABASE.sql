-- Palama shared request limits and workload indexes for Supabase.
-- Run once in Supabase SQL Editor. Safe to re-run.

begin;

create table if not exists public.palama_rate_limit_buckets (
  bucket_hash text primary key,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count >= 0),
  expires_at timestamptz not null
);

create index if not exists palama_rate_limit_expiry_idx
  on public.palama_rate_limit_buckets (expires_at);

alter table public.palama_rate_limit_buckets enable row level security;
revoke all on public.palama_rate_limit_buckets from public, anon, authenticated;
grant all on public.palama_rate_limit_buckets to service_role;

create or replace function public.consume_rate_limit_bucket(
  p_bucket_key text,
  p_limit integer,
  p_window_ms integer
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_window_ms bigint;
  v_window_start timestamptz;
  v_hash text;
  v_count integer;
  v_retry integer;
begin
  if p_bucket_key is null or length(p_bucket_key) < 1 or length(p_bucket_key) > 512 then
    raise exception 'invalid bucket key';
  end if;
  if p_limit < 1 or p_limit > 1000000 then
    raise exception 'invalid rate limit';
  end if;
  if p_window_ms < 1000 or p_window_ms > 604800000 then
    raise exception 'invalid rate limit window';
  end if;

  v_window_ms := p_window_ms::bigint;
  v_window_start := to_timestamp(
    floor(extract(epoch from v_now) * 1000 / v_window_ms) * v_window_ms / 1000
  );
  -- Store only a digest so user IDs and client addresses never appear in this table.
  v_hash := md5(p_bucket_key);

  insert into public.palama_rate_limit_buckets as current_bucket
    (bucket_hash, window_started_at, request_count, expires_at)
  values
    (v_hash, v_window_start, 1, v_window_start + (v_window_ms * 2) * interval '1 millisecond')
  on conflict (bucket_hash) do update
    set window_started_at = excluded.window_started_at,
        request_count = case
          when current_bucket.window_started_at = excluded.window_started_at
            then current_bucket.request_count + 1
          else 1
        end,
        expires_at = excluded.expires_at
  returning request_count into v_count;

  v_retry := greatest(1, ceil(extract(epoch from (
    v_window_start + (v_window_ms * interval '1 millisecond') - v_now
  )))::integer);

  return jsonb_build_object(
    'allowed', v_count <= p_limit,
    'retry_after_sec', v_retry,
    'remaining', greatest(0, p_limit - v_count)
  );
end;
$$;

revoke all on function public.consume_rate_limit_bucket(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_rate_limit_bucket(text, integer, integer)
  to service_role;

-- Indexes for the known user/time access patterns. Check both the table and
-- columns first so this migration also works on projects with optional tables.
do $$
begin
  if to_regclass('public.token_usage') is not null
     and exists (select 1 from pg_attribute where attrelid = to_regclass('public.token_usage') and attname = 'user_id' and not attisdropped)
     and exists (select 1 from pg_attribute where attrelid = to_regclass('public.token_usage') and attname = 'created_at' and not attisdropped) then
    execute 'create index if not exists palama_token_usage_user_created_idx on public.token_usage (user_id, created_at desc)';
    execute 'create index if not exists palama_token_usage_created_idx on public.token_usage (created_at desc)';
  end if;

  if to_regclass('public.api_usage') is not null
     and exists (select 1 from pg_attribute where attrelid = to_regclass('public.api_usage') and attname = 'user_id' and not attisdropped)
     and exists (select 1 from pg_attribute where attrelid = to_regclass('public.api_usage') and attname = 'created_at' and not attisdropped) then
    execute 'create index if not exists palama_api_usage_user_created_idx on public.api_usage (user_id, created_at desc)';
  end if;

  if to_regclass('public.waitlist_access') is not null
     and exists (select 1 from pg_attribute where attrelid = to_regclass('public.waitlist_access') and attname = 'user_id' and not attisdropped) then
    execute 'create index if not exists palama_waitlist_access_user_idx on public.waitlist_access (user_id)';
  end if;
end;
$$;

commit;

-- Install an idempotent cleanup job when Supabase pg_cron is already enabled.
-- If it is unavailable, this migration still succeeds; enable pg_cron and run
-- the manual two-argument schedule command documented below when convenient.
do $$
declare
  v_job_id bigint;
begin
  if to_regclass('cron.job') is not null then
    execute 'select jobid from cron.job where jobname = $1 limit 1'
      into v_job_id using 'palama-rate-limit-cleanup';
    if v_job_id is not null then
      execute 'select cron.unschedule($1)' using v_job_id;
    end if;
    execute 'select cron.schedule($1, $2, $3)'
      into v_job_id
      using 'palama-rate-limit-cleanup', '*/15 * * * *',
        'delete from public.palama_rate_limit_buckets where expires_at < now()';
  end if;
exception when others then
  raise notice 'Could not install Palama rate-limit cleanup job. Enable pg_cron, then schedule cleanup manually.';
end;
$$;

-- Manual fallback if this project has pg_cron but the automatic setup above
-- could not run (execute only once):
-- select cron.schedule('*/15 * * * *',
--   $$delete from public.palama_rate_limit_buckets where expires_at < now()$$);
