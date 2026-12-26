-- Paddle billing support. Apply once in the Supabase SQL Editor as the
-- database owner before deploying the Paddle-enabled application.
-- Existing Freemius rows and the current entitlement functions are preserved.
begin;

alter table public.plan_catalog
  add column if not exists paddle_price_ids jsonb not null default '{}'::jsonb;

alter table public.user_subscriptions
  add column if not exists billing_provider text not null default 'freemius',
  add column if not exists paddle_customer_id text,
  add column if not exists paddle_subscription_id text,
  add column if not exists paddle_price_id text,
  add column if not exists provider_event_at timestamptz;

create unique index if not exists user_subscriptions_paddle_subscription_idx
  on public.user_subscriptions (paddle_subscription_id)
  where paddle_subscription_id is not null;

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
  'Upserts plan allowances plus Freemius and Paddle identifiers from the application. Service role only.';

commit;
