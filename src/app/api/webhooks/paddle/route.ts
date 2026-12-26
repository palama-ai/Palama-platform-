import { NextResponse } from 'next/server'
import { getAdminClient } from '@/lib/token-usage'
import { resolveUserByEmail, invalidateEntitlement } from '@/lib/billing'
import { verifyClaimToken } from '@/lib/freemius'
import { paddleApiRequest, resolvePlanByPaddlePriceId, verifyPaddleSignature } from '@/lib/paddle'
import { readBoundedBody, BodyTooLargeError } from '@/lib/bounded-body'

export const dynamic = 'force-dynamic'

type PaddleRecord = Record<string, any>

function stringValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function paddleStatus(value: unknown): string {
  const status = String(value || '').toLowerCase()
  if (status === 'active') return 'active'
  if (status === 'trialing') return 'trialing'
  if (status === 'past_due') return 'past_due'
  if (status === 'canceled' || status === 'cancelled' || status === 'paused') return 'cancelled'
  return 'failed'
}

function firstPrice(item: PaddleRecord): PaddleRecord | null {
  if (!item || typeof item !== 'object') return null
  return (item.price && typeof item.price === 'object' ? item.price : null) || null
}

function priceAmountUsd(price: PaddleRecord | null): number | null {
  const unitPrice = price?.unit_price
  const cents = Number(unitPrice?.amount)
  const currency = String(unitPrice?.currency_code || '').toUpperCase()
  return currency === 'USD' && Number.isFinite(cents) ? cents / 100 : null
}

async function getCustomerEmail(customerId: string | null): Promise<string | null> {
  if (!customerId || !/^ctm_[a-z\d]{20,40}$/i.test(customerId)) return null
  try {
    const result = await paddleApiRequest(`/customers/${customerId}`)
    const data = result.data as PaddleRecord | undefined
    return stringValue(data?.email)?.toLowerCase() || null
  } catch {
    return null
  }
}

/** POST /api/webhooks/paddle — signed, idempotent subscription state mirror. */
export async function POST(request: Request) {
  let rawBody: string
  try {
    rawBody = await readBoundedBody(request, 1_000_000)
  } catch (error) {
    return NextResponse.json({ error: error instanceof BodyTooLargeError ? 'Payload too large' : 'Invalid body' }, { status: 413 })
  }

  if (!verifyPaddleSignature(rawBody, request.headers.get('paddle-signature'))) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  let event: PaddleRecord
  try {
    event = JSON.parse(rawBody) as PaddleRecord
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }
  const eventId = stringValue(event.event_id)
  const eventType = stringValue(event.event_type)
  if (!eventId || !eventType) return NextResponse.json({ error: 'Invalid event envelope' }, { status: 400 })
  if (!['subscription.created', 'subscription.updated', 'subscription.canceled'].includes(eventType)) {
    return NextResponse.json({ received: true })
  }

  const data = event.data as PaddleRecord | undefined
  const paddleSubscriptionId = stringValue(data?.id)
  const items = Array.isArray(data?.items) ? data.items as PaddleRecord[] : []
  const selectedItem = items.find((item) => {
    const price = firstPrice(item)
    return Boolean(resolvePlanByPaddlePriceId(stringValue(price?.id) || stringValue(item?.price_id)))
  })
  const selectedPrice = selectedItem ? firstPrice(selectedItem) : null
  const priceId = stringValue(selectedPrice?.id) || stringValue(selectedItem?.price_id)
  const mapped = resolvePlanByPaddlePriceId(priceId)
  if (!paddleSubscriptionId || !/^sub_[a-z\d]{20,40}$/i.test(paddleSubscriptionId) || !mapped) {
    // The Paddle account may send unrelated catalog events to this destination.
    // Acknowledge unsupported subscriptions so Paddle does not retry forever;
    // only IDs configured for Palama can ever create entitlements.
    return NextResponse.json({ received: true, ignored: true })
  }

  const admin = await getAdminClient()
  if (!admin) return NextResponse.json({ error: 'Billing store unavailable' }, { status: 503 })

  const payloadForAudit = {
    provider: 'paddle',
    event_type: eventType,
    occurred_at: stringValue(event.occurred_at),
    subscription_id: paddleSubscriptionId,
    price_id: priceId,
  }
  const prefixedEventId = `paddle:${eventId}`
  const inserted = await admin.from('billing_events').insert({
    event_id: prefixedEventId,
    type: eventType,
    processed: false,
    payload: payloadForAudit,
  }).select('event_id').maybeSingle()
  if (inserted.error && inserted.error.code !== '23505') {
    return NextResponse.json({ error: 'Could not record event' }, { status: 503 })
  }
  if (inserted.error?.code === '23505') {
    const existing = await admin.from('billing_events').select('processed').eq('event_id', prefixedEventId).maybeSingle()
    if (existing.data?.processed) return NextResponse.json({ received: true, duplicate: true })
  }

  try {
    const subscriptionId = `paddle:${paddleSubscriptionId}`
    const { data: previous, error: previousError } = await admin.from('user_subscriptions')
      .select('user_id,email,plan_key,status,current_period_end,cancel_at_period_end,provider_event_at')
      .eq('subscription_id', subscriptionId).maybeSingle()
    if (previousError) throw new Error('Subscription lookup failed')

    const occurredAt = stringValue(event.occurred_at)
    if (occurredAt && previous?.provider_event_at && Date.parse(previous.provider_event_at) > Date.parse(occurredAt)) {
      await admin.from('billing_events').update({ processed: true, error: null }).eq('event_id', prefixedEventId)
      return NextResponse.json({ received: true, stale: true })
    }

    const customData = data?.custom_data && typeof data.custom_data === 'object' ? data.custom_data as PaddleRecord : {}
    const signedClaim = verifyClaimToken(stringValue(customData.palama_claim_token))
    const customerId = stringValue(data?.customer_id)
    const email = stringValue(data?.customer_email)?.toLowerCase() || await getCustomerEmail(customerId)
    const userId = signedClaim?.userId || await resolveUserByEmail(email)
    const status = paddleStatus(data?.status)
    const scheduledChange = data?.scheduled_change as PaddleRecord | null | undefined
    const cancelAtPeriodEnd = String(scheduledChange?.action || '').toLowerCase() === 'cancel'
    const currentPeriodEnd = stringValue(data?.current_billing_period?.ends_at)
      || previous?.current_period_end
      || null
    const unitPrice = selectedPrice?.unit_price as PaddleRecord | undefined
    const currency = stringValue(unitPrice?.currency_code)?.toUpperCase() || 'USD'
    const amountUsd = priceAmountUsd(selectedPrice)

    const { error: saveError } = await admin.from('user_subscriptions').upsert({
      subscription_id: subscriptionId,
      billing_provider: 'paddle',
      paddle_subscription_id: paddleSubscriptionId,
      paddle_customer_id: customerId,
      paddle_price_id: priceId,
      provider_event_at: occurredAt,
      user_id: userId || previous?.user_id || null,
      email: email || previous?.email || signedClaim?.email || null,
      plan_key: mapped.planKey,
      cycle: mapped.cycle,
      status: eventType === 'subscription.canceled' ? 'cancelled' : status,
      amount_usd: amountUsd,
      currency,
      current_period_end: currentPeriodEnd,
      cancel_at_period_end: eventType === 'subscription.canceled' ? false : cancelAtPeriodEnd,
      raw: {
        provider: 'paddle',
        event_type: eventType,
        occurred_at: occurredAt,
        status: data?.status,
        customer_id: customerId,
        price_id: priceId,
      },
      updated_at: new Date().toISOString(),
    }, { onConflict: 'subscription_id' })
    if (saveError) throw new Error('Subscription update failed')

    if (userId) invalidateEntitlement(userId)
    await admin.from('billing_events').update({ processed: true, error: null }).eq('event_id', prefixedEventId)
    return NextResponse.json({ received: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Processing failed'
    await admin.from('billing_events').update({ processed: false, error: message.slice(0, 240) }).eq('event_id', prefixedEventId)
    return NextResponse.json({ error: 'Event processing failed' }, { status: 500 })
  }
}
