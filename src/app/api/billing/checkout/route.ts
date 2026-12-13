import { NextResponse } from 'next/server'
import { resolveBillingUser } from '@/lib/billing-auth'
import { recordBillingIntent, syncPlanCatalog } from '@/lib/billing'
import { buildHostedCheckoutUrl, freemiusPlanIdFor, signClaimToken } from '@/lib/freemius'
import { getPlanByKey, type BillingCycle, type PlanKey } from '@/lib/plans'

export const dynamic = 'force-dynamic'

const ALLOWED_CYCLES: BillingCycle[] = ['monthly', 'annual', 'lifetime']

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
  const cycle = ALLOWED_CYCLES.includes(requestedCycle) ? requestedCycle : 'monthly'

  const planId = freemiusPlanIdFor(plan.key, cycle)
  if (!planId) {
    return NextResponse.json(
      {
        error:
          'This plan is not available for checkout yet. Billing configuration is incomplete.',
        code: 'billing_not_configured',
      },
      { status: 503 }
    )
  }

  void syncPlanCatalog()
  await recordBillingIntent(user.id, user.email || null, plan.key as PlanKey)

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
