import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import { getAdminClient } from '@/lib/token-usage'
import { getEntitlement, invalidateEntitlement, resolveUserByEmail, syncPlanCatalog } from '@/lib/billing'
import { verifyFreemiusSignature } from '@/lib/freemius'
import { parseFreemiusEvent } from '@/lib/freemius-event'
import { resolvePlanByFreemiusPlanId, type PlanKey } from '@/lib/plans'

export const dynamic = 'force-dynamic'

const MAX_WEBHOOK_BYTES = 1_000_000

async function resolvePlanKey(planId: string | null): Promise<PlanKey> {
  if (!planId) return 'access'

  const fromEnv = resolvePlanByFreemiusPlanId(planId)
  if (fromEnv) return fromEnv

  try {
    const admin = await getAdminClient()
    if (admin) {
      const { data } = await admin.from('plan_catalog').select('plan_key,freemius_plan_ids')
      for (const row of Array.isArray(data) ? data : []) {
        const ids = row?.freemius_plan_ids as Record<string, unknown> | null
        if (ids && Object.values(ids).some((id) => String(id) === planId)) {
          return String(row.plan_key) as PlanKey
        }
      }
    }
  } catch {}

  // Unknown plan ids never grant a paid allowance.
  return 'access'
}

/**
 * POST /api/webhooks/freemius
 *
 * Unsigned events are rejected. Each event id is recorded once (idempotent)
 * before anything is written, then mapped to a subscription row and bound to a
 * Supabase user by email when possible. The plan allowance itself is resolved
 * from plan_catalog by the budget RPCs — this route only records billing state.
 */
export async function POST(request: Request) {
  let raw: string
  try {
    raw = await request.text()
  } catch {
    return NextResponse.json({ error: 'Unreadable request body' }, { status: 400 })
  }
  if (Buffer.byteLength(raw, 'utf8') > MAX_WEBHOOK_BYTES) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 })
  }

  const signature = verifyFreemiusSignature(raw, request.headers)
  if (!signature.ok) {
    console.warn('[Freemius] POST rejected', signature.reason)
    return NextResponse.json(
      { error: 'Invalid webhook signature', code: signature.reason || 'invalid_signature' },
      { status: 401 }
    )
  }

  let payload: unknown
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object')
    payload = parsed
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 })
  }

  const event = parseFreemiusEvent(payload, `sha256:${createHash('sha256').update(raw).digest('hex')}`)
  // Webhook configuration notifications can contain the callback URL.
  // Acknowledge them without persisting the payload or touching entitlements.
  if (event.type.startsWith('webhook.')) {
    return NextResponse.json({ received: true, ignored: true })
  }

  if (event.subscriptionId.startsWith('evt:') || !/^(license|payment|subscription)\./i.test(event.type)) {
    return NextResponse.json({ received: true, ignored: true })
  }
  const admin = await getAdminClient()
  if (!admin) {
    return NextResponse.json({ error: 'Billing database unavailable' }, { status: 503 })
  }

  const eventId =
    String(
      (payload as Record<string, unknown>)?.id ??
        (payload as Record<string, unknown>)?.event_id ??
        ''
    ).slice(0, 200) ||
    `sha256:${createHash('sha256').update(raw).digest('hex')}`

  try {
    const { data: existing } = await admin
      .from('billing_events')
      .select('event_id,processed')
      .eq('event_id', eventId)
      .maybeSingle()
    if (existing?.processed) {
      return NextResponse.json({ received: true, duplicate: true })
    }

    const { error: logError } = existing ? { error: null } : await admin.from('billing_events').insert({
      event_id: eventId,
      type: event.type,
      payload,
      processed: false,
    })
    if (logError) {
      // A concurrent redelivery of the same event already owns it: treat as
      // duplicate instead of double-processing.
      if (/duplicate|unique/i.test(String(logError.message))) {
        return NextResponse.json({ received: true, duplicate: true })
      }
      return NextResponse.json({ error: 'Could not record webhook event' }, { status: 500 })
    }

    // Catalog sync first: a newly configured plan id must resolve before the
    // subscription row is written, otherwise the buyer would stay on Access.
    await syncPlanCatalog(true)
    const resolvedKey = await resolvePlanKey(event.freemiusPlanId)

    // Freemius dashboard events often carry only a license id, with no user.
    const fields = 'subscription_id,user_id,freemius_user_id,freemius_license_id,email,plan_key,current_period_end,cycle,status,freemius_plan_id,cancel_at_period_end,amount_usd'
    const { data: direct, error: lookupError } = await admin.from('user_subscriptions')
      .select(fields).eq('subscription_id', event.subscriptionId).maybeSingle()
    if (lookupError) throw lookupError
    const licenseId = event.freemiusLicenseId ?? direct?.freemius_license_id
    const alias = 'lic:' + licenseId
    const { data: related, error: relatedError } = licenseId
      ? await admin.from('user_subscriptions').select(fields).eq('freemius_license_id', licenseId)
          .order('updated_at', { ascending: false })
      : { data: [], error: null }
    if (relatedError) throw relatedError
    const licenseRow = related?.find((r: { subscription_id: string }) => r.subscription_id === alias)
    const subscription = related?.find((r: { subscription_id: string }) => r.subscription_id.startsWith('fs:'))
    const licenseOnly = event.subscriptionId === alias
    const previous = (licenseOnly ? subscription : direct) ?? direct ?? licenseRow
    const target = licenseOnly && subscription ? subscription.subscription_id : event.subscriptionId
    const terminal = event.status === 'refunded' || event.status === 'expired' || (event.status === 'cancelled' && !event.cancelAtPeriodEnd)
    const renewalStopped = previous?.cancel_at_period_end && event.type !== 'subscription.created'

    const cancellation = !terminal && (event.cancelAtPeriodEnd || renewalStopped)
    const planKey = !event.freemiusPlanId ? previous?.plan_key ?? resolvedKey : resolvedKey
    // A delayed cancellation must not restore access after a refund or trial termination.
    if (!terminal && (cancellation || event.type === 'license.updated') && ['refunded', 'expired', 'cancelled'].includes(previous?.status)) {
      await admin.from('billing_events').update({ processed: true }).eq('event_id', eventId)
      return NextResponse.json({ received: true, ignored: true })
    }
    const end = event.currentPeriodEnd ?? previous?.current_period_end ?? null
    const trial = previous?.status === 'trialing'
    const status = cancellation
      ? (!trial && end && Date.parse(end) > Date.now() ? 'active' : 'cancelled')
      : event.status
    const boundUserId = previous?.user_id || licenseRow?.user_id || (await resolveUserByEmail(event.email)) || null

    const { error: upsertError } = await admin.from('user_subscriptions').upsert(
      {
        subscription_id: target,
        user_id: boundUserId,
        freemius_user_id: event.freemiusUserId ?? previous?.freemius_user_id ?? null,
        freemius_license_id: event.freemiusLicenseId ?? previous?.freemius_license_id ?? null,
        freemius_plan_id: event.freemiusPlanId ?? previous?.freemius_plan_id ?? null,
        plan_key: planKey,
        email: event.email || previous?.email || null,
        cycle: event.cycle ?? previous?.cycle ?? null,
        status,
        amount_usd: event.amountUSD ?? previous?.amount_usd ?? null,
        currency: event.currency,
        current_period_end: cancellation && trial ? null : end,
        cancel_at_period_end: Boolean(cancellation),
        raw: payload,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'subscription_id' }
    )
    if (upsertError) {
      await admin
        .from('billing_events')
        .update({ processed: false, error: String(upsertError.message).slice(0, 500) })
        .eq('event_id', eventId)
      return NextResponse.json({ error: 'Could not store subscription' }, { status: 500 })
    }

    // Retire the duplicate license row so it cannot resurrect the paid budget.
    // A revoked license also ends all entitlements that depend on that license.
    if (licenseId && (terminal && licenseOnly || (target !== alias && licenseRow))) {
      let others = admin.from('user_subscriptions')
        .update({ status: terminal ? status : 'cancelled', cancel_at_period_end: false })
        .eq('freemius_license_id', licenseId).neq('subscription_id', target)
        .in('status', ['active','trialing','past_due'])
      if (!(terminal && licenseOnly)) others = others.eq('subscription_id', alias)
      const { error } = await others
      if (error) throw error
    }
    const { error: processedError } = await admin.from('billing_events')
      .update({ processed: true, error: null }).eq('event_id', eventId)
    if (processedError) throw processedError

    if (boundUserId) {
      invalidateEntitlement(boundUserId)
      // Warm the cache so the next /api/usage/quota call sees the new allowance.
      await getEntitlement(boundUserId)
    }

    return NextResponse.json({
      received: true,
      plan: planKey,
      status,
      bound: Boolean(boundUserId),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    try {
      await admin
        .from('billing_events')
        .update({ processed: false, error: message.slice(0, 500) })
        .eq('event_id', eventId)
    } catch {}
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}
