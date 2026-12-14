-- One-time repair for historical dashboard events already stored by Palama.
-- Only uses the latest recorded event per license. Never resets usage or reservations.
begin;
do $repair$
declare
  affected_users text[];
  changed_count bigint;
  budget_count bigint;
begin
with events as (
  select coalesce(payload #>> '{objects,license,id}', payload #>> '{objects,subscription,license_id}',
                  payload #>> '{data,license_id}', payload #>> '{objects,license_id}') as license_id,
         coalesce(payload #>> '{objects,subscription,id}', payload #>> '{data,subscription_id}') as sub_id,
         type, received_at, payload, event_id
    from public.billing_events
   where processed and type ~ '^(license|subscription|payment)\.'
), latest as (
  select distinct on (license_id) * from events where license_id ~ '^[1-9][0-9]*$'
   order by license_id, received_at desc, event_id desc
), candidates as (
select s.subscription_id, s.user_id, s.updated_at, e.type,
       case when e.type = 'license.expired' then 'expired'
            when e.type in ('subscription.cancelled','subscription.canceled')
             and s.subscription_id = 'fs:' || e.sub_id and s.status <> 'trialing' and s.current_period_end > now() then 'active'
            else 'cancelled' end as new_status,
       e.type in ('subscription.cancelled','subscription.canceled') as stop_renewal
from public.user_subscriptions s join latest e on s.freemius_license_id::text = e.license_id
where s.status in ('active','trialing','past_due')
  and (s.updated_at <= e.received_at or s.raw = e.payload)
  and (e.type in ('license.deleted','license.cancelled','license.canceled','license.expired')
    or (e.type in ('subscription.cancelled','subscription.canceled')
        and ((s.subscription_id = 'fs:' || e.sub_id and (s.current_period_end is not null or s.status = 'trialing'))
          or (s.subscription_id = 'lic:' || e.license_id and exists (
            select 1 from public.user_subscriptions other
             where other.subscription_id = 'fs:' || e.sub_id
               and other.freemius_license_id = s.freemius_license_id
               and other.user_id = s.user_id)))))
), changed as (
update public.user_subscriptions s
   set status = r.new_status, cancel_at_period_end = r.stop_renewal
  from candidates r
 where s.subscription_id = r.subscription_id
   and s.updated_at = r.updated_at
   and (s.status, s.cancel_at_period_end) is distinct from (r.new_status, r.stop_renewal)
 returning s.user_id
)
select array_agg(distinct user_id), count(*) into affected_users, changed_count from changed;

-- Recompute in a separate statement so the budget function sees the updated subscriptions.
update public.weekly_budget_state w
   set budget_usd = public.effective_plan_weekly_budget(w.user_id), updated_at = now()
 where w.user_id = any(affected_users)
   and w.budget_usd is distinct from public.effective_plan_weekly_budget(w.user_id);
get diagnostics budget_count = row_count;
perform set_config('palama.repaired_subscriptions', changed_count::text, true);
perform set_config('palama.repaired_budgets', budget_count::text, true);
end;
$repair$;
select current_setting('palama.repaired_subscriptions')::bigint as subscriptions_updated,
       current_setting('palama.repaired_budgets')::bigint as budgets_updated;
commit;
