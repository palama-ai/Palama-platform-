import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { normalizeEntitlement, getEntitlement, getSubscriptionForUser, isPaidEntitlement, syncPlanCatalog } from '@/lib/billing'
import { publicCheckoutConfig } from '@/lib/freemius'
import { getBillingProvider, publicPaddleCheckoutConfig } from '@/lib/paddle'
import { ACCESS_WEEKLY_BUDGET_USD, PLANS } from '@/lib/plans'
import { autoRenewal, getBudgetSnapshot } from '@/lib/budget'
import { NEW_PAID_SUBSCRIPTIONS_PAUSED } from '@/lib/subscription-pause'

export const dynamic = 'force-dynamic'

/**
 * GET /api/billing/status — the caller's plan, usage percentages, the plan
 * catalog and the public Freemius checkout config (ids/public key only).
 *
 * Usage is returned as percentages only: users are never shown a dollar
 * balance. The authoritative allowance stays server-side.
 */
export async function GET(request: Request) {
  const supabase = await createClient()
  let user = (await supabase.auth.getUser()).data.user

  if (!user) {
    // Desktop opens /pricing in an external browser, so it may authenticate
    // with its Supabase JWT instead of a cookie session.
    const bearer = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim()
    if (bearer.split('.').length === 3) {
      try {
        user = (await supabase.auth.getUser(bearer)).data.user
      } catch {
        user = null
      }
    }
  }

  if (!user) {
    return NextResponse.json({ error: 'Login required' }, { status: 401 })
  }

  // Keep plan_catalog aligned with src/lib/plans.ts (cached, non-blocking).
  void syncPlanCatalog()

  // Use a single database snapshot for plan and remaining allowance.
  const [snapshot, subscription] = await Promise.all([
    getBudgetSnapshot(user.id),
    getSubscriptionForUser(user.id),
  ])
  const { quota } = snapshot
  const entitlement = snapshot.entitlement
    ? normalizeEntitlement(snapshot.entitlement)
    : await getEntitlement(user.id)

  const config = getBillingProvider() === 'paddle'
    ? publicPaddleCheckoutConfig()
    : { ...publicCheckoutConfig(), provider: 'freemius' as const, clientToken: null, environment: null }

  const active = isPaidEntitlement(entitlement)
  const checkout = NEW_PAID_SUBSCRIPTIONS_PAUSED
    ? { provider: config.provider, configured: active && config.configured,
        embedded: false, productId: null, publicKey: null, clientToken: null,
        environment: null, portalUrl: config.portalUrl, plans: {} }
    : config

  return NextResponse.json(
    {
      plan: {
        key: entitlement.planKey,
        auto_renew: autoRenewal(snapshot.entitlement ?? {
          is_paid: entitlement.isPaid, status: entitlement.status, cycle: entitlement.cycle,
          subscription_id: entitlement.subscriptionId, cancel_at_period_end: entitlement.cancelAtPeriodEnd,
        }),
        account_email: user.email ?? null,
        subscription_id: entitlement.subscriptionId,
        name: entitlement.planName,
        is_paid: entitlement.isPaid,
        active,
        status: entitlement.status,
        current_period_end: entitlement.currentPeriodEnd,
        cancel_at_period_end: entitlement.cancelAtPeriodEnd,
        cycle: entitlement.cycle,
        // Weekly capacity relative to Access (1×). Displayed instead of dollars.
        usage_multiplier: Math.round((entitlement.weeklyBudgetUSD / ACCESS_WEEKLY_BUDGET_USD) * 100) / 100,
      },
      quota: {
        used_percent: quota.used_percent,
        remaining_percent: quota.remaining_percent,
        is_exceeded: quota.is_exceeded,
        unknown: quota.unknown,
        week_start: quota.week_start,
        resets_at: quota.resets_at,
        used_tokens: quota.used_tokens,
      },
      subscription: subscription
        ? {
            plan_key: subscription.plan_key,
            status: subscription.status,
            cycle: subscription.cycle,
            current_period_end: subscription.current_period_end,
            cancel_at_period_end: subscription.cancel_at_period_end,
          }
        : null,
      plans: PLANS.map((plan) => ({
        key: plan.key,
        name: plan.name,
        tagline: plan.tagline,
        is_paid: plan.isPaid,
        badge: plan.badge || null,
        features: plan.features,
        pricing: plan.pricing.map((p) => ({
          cycle: p.cycle,
          amount_usd: p.amountUSD,
          period_label: p.periodLabel,
          note: p.note || null,
          available: plan.isPaid && checkout.configured && Boolean(config.plans[plan.key]?.[p.cycle]),
        })),
        usage_multiplier:
          Math.round((plan.weeklyBudgetUSD / ACCESS_WEEKLY_BUDGET_USD) * 100) / 100,
      })),
      checkout,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  )
}
