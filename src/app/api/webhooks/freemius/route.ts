import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import { getAdminClient } from '@/lib/token-usage'
import { getEntitlement, invalidateEntitlement, resolveUserByEmail, syncPlanCatalog } from '@/lib/billing'
import { verifyFreemiusSignature } from '@/lib/freemius'
import { parseFreemiusEvent } from '@/lib/freemius-event'
import { resolvePlanByFreemiusPlanId, type PlanKey } from '@/lib/plans'

export const dynamic = 'force-dynamic'

const MAX_WEBHOOK_BYTES = 1_000_000

/** Safe endpoint check for the Freemius dashboard or a browser visit. */
export async function GET(request: Request) {
  const signature = verifyFreemiusSignature('', request.headers, undefined, request.url)
  if (!signature.ok) {
    return NextResponse.json(
      { error: 'Invalid webhook secret', code: signature.reason || 'invalid_signature' },
      { status: 401 }
    )
  }

  return NextResponse.json({
    ok: true,
    message: 'Freemius webhook endpoint is reachable. Event notifications are accepted by POST.',
  })
}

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

  const signature = verifyFreemiusSignature(raw, request.headers, undefined, request.url)
  if (!signature.ok) {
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

  const admin = await getAdminClient()
  if (!admin) {
    return NextResponse.json({ error: 'Billing database unavailable' }, { status: 503 })
  }

  const event = parseFreemiusEvent(payload, `sha256:${createHash('sha256').update(raw).digest('hex')}`)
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
      .select('event_id')
      .eq('event_id', eventId)
      .maybeSingle()
    if (existing) {
      return NextResponse.json({ received: true, duplicate: true })
    }

    const { error: logError } = await admin.from('billing_events').insert({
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
    const planKey = await resolvePlanKey(event.freemiusPlanId)

    const { data: previous } = await admin
      .from('user_subscriptions')
      .select('user_id')
      .eq('subscription_id', event.subscriptionId)
      .maybeSingle()

    const boundUserId = previous?.user_id || (await resolveUserByEmail(event.email)) || null

    const { error: upsertError } = await admin.from('user_subscriptions').upsert(
      {
        subscription_id: event.subscriptionId,
        user_id: boundUserId,
        freemius_user_id: event.freemiusUserId,
        freemius_license_id: event.freemiusLicenseId,
        freemius_plan_id: event.freemiusPlanId,
        plan_key: planKey,
        email: event.email,
        cycle: event.cycle,
        status: event.status,
        amount_usd: event.amountUSD,
        currency: event.currency,
        current_period_end: event.currentPeriodEnd,
        cancel_at_period_end: event.cancelAtPeriodEnd,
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

    await admin.from('billing_events').update({ processed: true }).eq('event_id', eventId)

    if (boundUserId) {
      invalidateEntitlement(boundUserId)
      // Warm the cache so the next /api/usage/quota call sees the new allowance.
      await getEntitlement(boundUserId)
    }

    return NextResponse.json({
      received: true,
      plan: planKey,
      status: event.status,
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
