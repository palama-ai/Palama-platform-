import { upgradeLink } from '@/lib/freemius-upgrade'
import { getAdminClient } from '@/lib/token-usage'
import { NextResponse } from 'next/server'
import { resolveBillingUser } from '@/lib/billing-auth'
import { NEW_PAID_SUBSCRIPTIONS_PAUSED, SUBSCRIPTION_PAUSE_MESSAGE } from '@/lib/subscription-pause'
import { recordBillingIntent, syncPlanCatalog } from '@/lib/billing'
import { buildHostedCheckoutUrl, freemiusPlanIdFor, signClaimToken } from '@/lib/freemius'
import { getBillingProvider, getPaddleConfig, paddlePriceIdFor } from '@/lib/paddle'
import { getPlanByKey, type BillingCycle, type PlanKey } from '@/lib/plans'

export const dynamic = 'force-dynamic'

const ALLOWED_CYCLES: BillingCycle[] = ['monthly', 'annual']

/**
 * POST /api/billing/checkout
 * Body: { plan: "flow" | "prime", cycle?: "monthly" | "annual" }
 *
 * Records the billing intent (so the webhook can bind the purchase by email)
 * and returns everything the browser needs for Freemius checkout: the plan id
 * for the embedded SDK, a hosted fallback URL, and (for the desktop flow) a
 * short-lived claim token.
 */
export async function POST(request: Request) {
  const user = await resolveBillingUser(request)
  if (!user) {
    return NextResponse.json({ error: 'Login required' }, { status: 401 })
  }

  let body: Record<string, unknown> = {}
  try {
    const parsed = await request.json()
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const plan = getPlanByKey(String(body.plan || ''))
  if (!plan || plan.key === 'access') {
    return NextResponse.json(
      { error: 'Choose a paid plan: flow or prime.' },
      { status: 400 }
    )
  }

  const requestedCycle = String(body.cycle || 'monthly').toLowerCase() as BillingCycle
  if (!ALLOWED_CYCLES.includes(requestedCycle)) {
    return NextResponse.json({ error: 'Invalid billing cycle' }, { status: 400 })
  }
  const cycle = requestedCycle

  const paused = () => NextResponse.json(
    { code: 'new_subscriptions_paused', error: SUBSCRIPTION_PAUSE_MESSAGE },
    { status: 503, headers: { 'Cache-Control': 'no-store' } }
  )
  const provider = getBillingProvider()
  // Only an authorized Freemius Flow-to-Prime change can reuse a subscription.
  if (NEW_PAID_SUBSCRIPTIONS_PAUSED && (provider !== 'freemius' || plan.key !== 'prime')) {
    return paused()
  }
  if (provider === 'paddle' && !getPaddleConfig().configured) {
    return NextResponse.json({
      error: 'Paddle checkout is not ready yet.',
      code: 'billing_not_configured',
    }, { status: 503 })
  }
  const planId = provider === 'paddle'
    ? paddlePriceIdFor(plan.key, cycle)
    : freemiusPlanIdFor(plan.key, cycle)
  if (!planId) {
    if (NEW_PAID_SUBSCRIPTIONS_PAUSED) return paused()
    return NextResponse.json(
      {
        error:
          'This plan is not available for checkout yet. Billing configuration is incomplete.',
        code: 'billing_not_configured',
      },
      { status: 503 }
    )
  }

  // Read the active subscription directly. Never treat a failed lookup as Free.
  const unavailable = () => NextResponse.json(
    { code: 'billing_unavailable', error: 'We could not verify your subscription. Please try again later.' },
    { status: 503 }
  )
  try {
    const admin = await getAdminClient()
    if (!admin) return unavailable()
    const { data, error } = await admin.from('user_subscriptions')
      .select('subscription_id,freemius_license_id,plan_key,email')
      .eq('user_id', user.id)
      .in('plan_key', ['flow', 'prime'])
      .in('status', ['active', 'trialing', 'past_due'])
      .or(`current_period_end.is.null,current_period_end.gt.${new Date().toISOString()}`)
      .order('updated_at', { ascending: false }).limit(1).maybeSingle()
    if (error) return unavailable()
    if (data) {
      if (provider === 'paddle') {
        return NextResponse.json({ code: 'manage_existing_subscription' }, { status: 409 })
      }
      if (data.plan_key !== 'flow' || plan.key !== 'prime' || (cycle !== 'monthly' && cycle !== 'annual')) {
        return NextResponse.json({ code: 'manage_existing_subscription' }, { status: 409 })
      }
      if (!user.email_confirmed_at || !user.email) return unavailable()
      const hosted_url = await upgradeLink(data, user.email, planId, cycle)
      return NextResponse.json(
        { upgrade: true, plan: plan.key, cycle, plan_id: planId, hosted_url },
        { headers: { 'Cache-Control': 'private, no-store' } }
      )
    }
  } catch {
    // Never log authorized URLs or fall back to purchasing a second subscription.
    return unavailable()
  }

  if (NEW_PAID_SUBSCRIPTIONS_PAUSED) return paused()
  void syncPlanCatalog()
  await recordBillingIntent(user.id, user.email || null, plan.key as PlanKey)

  if (provider === 'paddle') {
    return NextResponse.json(
      {
        provider,
        plan: plan.key,
        cycle,
        plan_id: planId,
        hosted_url: null,
        email: user.email || null,
        // Paddle returns checkout custom data in the signed webhook. The token
        // is short-lived and bound to this authenticated Palama account.
        claim_token: signClaimToken(user.id, user.email || null, 86_400),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const hostedUrl = buildHostedCheckoutUrl({
    planKey: plan.key,
    cycle,
    email: user.email || null,
  })

  return NextResponse.json(
    {
      plan: plan.key,
      cycle,
      plan_id: planId,
      hosted_url: hostedUrl,
      email: user.email || null,
      // Lets a desktop user open the web checkout without a browser session.
      claim_token: signClaimToken(user.id, user.email || null),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  )
}
