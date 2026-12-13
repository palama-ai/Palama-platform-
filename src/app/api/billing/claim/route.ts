import { NextResponse } from 'next/server'
import { resolveBillingUser } from '@/lib/billing-auth'
import { findUnboundSubscriptionsByEmail, getEntitlement, invalidateEntitlement } from '@/lib/billing'
import { verifyClaimToken } from '@/lib/freemius'
import { getAdminClient } from '@/lib/token-usage'

export const dynamic = 'force-dynamic'

type Candidate = {
  subscription_id: string
  user_id: string | null
  email: string | null
}

async function findSubscriptionById(id: string): Promise<Candidate | null> {
  if (!id) return null
  try {
    const admin = await getAdminClient()
    if (!admin) return null
    const { data, error } = await admin
      .from('user_subscriptions')
      .select('subscription_id,user_id,email')
      .eq('subscription_id', id)
      .maybeSingle()
    if (error || !data) return null
    return data as Candidate
  } catch {
    return null
  }
}

async function findSubscriptionByLicense(licenseId: number): Promise<Candidate | null> {
  try {
    const admin = await getAdminClient()
    if (!admin) return null
    const { data, error } = await admin
      .from('user_subscriptions')
      .select('subscription_id,user_id,email')
      .eq('freemius_license_id', licenseId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (error || !data) return null
    return data as Candidate
  } catch {
    return null
  }
}

/**
 * POST /api/billing/claim
 * Body: { subscription_id?, license_id?, license_key?, email?, claim_token? }
 *
 * Binds a purchase the webhook could not attribute (no matching email, or the
 * browser had no session) to the caller. This is a safety net, not the primary
 * activation path — the Freemius webhook normally bound it already.
 */
export async function POST(request: Request) {
  let body: Record<string, unknown> = {}
  try {
    const parsed = await request.json()
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const sessionUser = await resolveBillingUser(request)
  const claimToken = verifyClaimToken(
    String(body.claim_token || request.headers.get('x-palama-claim-token') || '')
  )

  const userId = sessionUser?.id || claimToken?.userId || null
  const email = String(sessionUser?.email || claimToken?.email || body.email || '')
    .trim()
    .toLowerCase()

  if (!userId) {
    return NextResponse.json(
      { error: 'Login required to link a purchase.', code: 'login_required' },
      { status: 401 }
    )
  }

  const subscriptionId = String(body.subscription_id || body.license_key || '').trim()
  const licenseIdRaw = Number(body.license_id)
  const licenseId = Number.isSafeInteger(licenseIdRaw) && licenseIdRaw > 0 ? licenseIdRaw : null

  let candidate: Candidate | null = null
  if (subscriptionId) candidate = await findSubscriptionById(subscriptionId)
  if (!candidate && licenseId) candidate = await findSubscriptionByLicense(licenseId)

  if (!candidate && email) {
    const unbound = await findUnboundSubscriptionsByEmail(email)
    candidate = unbound[0] || null
  }

  if (!candidate) {
    return NextResponse.json(
      {
        error:
          'We could not find that purchase yet. Activation usually completes within a minute of payment — try again, or contact support with your receipt.',
        code: 'purchase_not_found',
      },
      { status: 404 }
    )
  }

  if (candidate.user_id && candidate.user_id !== userId) {
    return NextResponse.json(
      { error: 'That purchase is already linked to another account.', code: 'already_linked' },
      { status: 409 }
    )
  }

  if (!candidate.user_id) {
    try {
      const admin = await getAdminClient()
      if (!admin) throw new Error('admin client unavailable')
      const { error } = await admin
        .from('user_subscriptions')
        .update({ user_id: userId, updated_at: new Date().toISOString() })
        .eq('subscription_id', candidate.subscription_id)
        .is('user_id', null)
      if (error) throw new Error(error.message)
    } catch {
      return NextResponse.json(
        { error: 'Could not link the purchase right now. Please try again.', code: 'bind_failed' },
        { status: 503 }
      )
    }
  }

  invalidateEntitlement(userId)
  const entitlement = await getEntitlement(userId)

  return NextResponse.json(
    {
      linked: true,
      plan: {
        key: entitlement.planKey,
        name: entitlement.planName,
        is_paid: entitlement.isPaid,
        status: entitlement.status,
        current_period_end: entitlement.currentPeriodEnd,
      },
    },
    { headers: { 'Cache-Control': 'no-store' } }
  )
}
