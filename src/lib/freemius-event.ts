/**
 * Normalizes the different Freemius webhook payload shapes into one billing
 * record. Kept pure (no DB, no network) so it can be unit-tested — see
 * scripts/test-freemius-webhook.mjs.
 *
 * Freemius wraps objects in `objects.{user,license,subscription,plan,payment}`
 * and uses slightly different keys across event versions, so every field is
 * read from the known aliases and validated before use.
 */

type Json = Record<string, any>

export type ParsedFreemiusEvent = {
  type: string
  subscriptionId: string
  email: string
  freemiusUserId: number | null
  freemiusLicenseId: number | null
  freemiusPlanId: string | null
  cycle: string | null
  status: string
  cancelAtPeriodEnd: boolean
  currentPeriodEnd: string | null
  amountUSD: number | null
  currency: string
}

const STATUSES = new Set([
  'pending',
  'active',
  'trialing',
  'past_due',
  'cancelled',
  'expired',
  'refunded',
  'failed',
])

function asObject(value: unknown): Json {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : {}
}

function first(...values: unknown[]): unknown {
  for (const value of values) {
    if (value !== null && value !== undefined && String(value).trim() !== '') return value
  }
  return null
}

function validDate(value: unknown): string | null {
  if (!value) return null
  const parsed = new Date(String(value))
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
}

function numericId(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

function normalizeStatus(type: string, raw: unknown): {
  status: string
  cancelAtPeriodEnd: boolean
} {
  if (/refund/i.test(type)) return { status: 'refunded', cancelAtPeriodEnd: true }
  if (/expired/i.test(type)) return { status: 'expired', cancelAtPeriodEnd: false }
  if (/fail/i.test(type)) return { status: 'failed', cancelAtPeriodEnd: false }

  const value = String(raw || '').trim().toLowerCase()
  if (STATUSES.has(value)) return { status: value, cancelAtPeriodEnd: value === 'cancelled' }
  if (value === 'canceled') return { status: 'cancelled', cancelAtPeriodEnd: true }
  if (value === 'on-hold' || value === 'on_hold') return { status: 'past_due', cancelAtPeriodEnd: false }

  // Cancellation keeps the paid features until the current period ends.
  if (/cancel/i.test(type)) return { status: 'active', cancelAtPeriodEnd: true }
  return { status: 'active', cancelAtPeriodEnd: false }
}

export function parseFreemiusEvent(payload: unknown, eventId: string): ParsedFreemiusEvent {
  const root = asObject(payload)
  const objects = asObject(root.objects)
  const user = asObject(first(objects.user, root.user))
  const subscription = asObject(first(objects.subscription, root.subscription))
  const license = asObject(first(objects.license, root.license))
  const plan = asObject(first(objects.plan, root.plan))
  const payment = asObject(first(objects.payment, root.payment))

  const type = String(first(root.type, root.event, root.event_type) || '').slice(0, 120)

  const email = String(first(user.email, objects.user_email, root.email) || '')
    .trim()
    .toLowerCase()
    .slice(0, 320)

  const freemiusUserId = numericId(first(user.id, objects.user_id))
  const freemiusLicenseId = numericId(first(license.id, subscription.license_id, payment.license_id, objects.license_id))
  const subscriptionRawId = first(subscription.id, payment.subscription_id, objects.subscription_id)
  const subscriptionId = subscriptionRawId
    ? `fs:${String(subscriptionRawId)}`
    : freemiusLicenseId
      ? `lic:${freemiusLicenseId}`
      : `evt:${eventId}`

  const planIdRaw = first(
    subscription.plan_id,
    license.plan_id,
    payment.plan_id,
    plan.id,
    plan.plan_id,
    root.plan_id
  )
  const freemiusPlanId = planIdRaw === null ? null : String(planIdRaw).slice(0, 120)

  const currentPeriodEnd = validDate(
    first(
      subscription.current_period_end,
      subscription.expires_at,
      subscription.expiration,
      license.expiration,
      payment.expiration
    )
  )

  const normalized = normalizeStatus(
    type,
    first(subscription.status, license.status, root.status)
  )
  // Cancelled subscriptions keep their paid features until the current period
  // ends; only then do they stop being entitled. Refunds/expiry are final.
  const status =
    normalized.status === 'cancelled' &&
    currentPeriodEnd &&
    Date.parse(currentPeriodEnd) > Date.now()
      ? 'active'
      : normalized.status

  const cycleRaw = first(subscription.billing_cycle, plan.billing_cycle, root.billing_cycle)

  const amountRaw = first(payment.amount, subscription.price?.amount, plan.price?.amount)
  const amountNumber = Number(amountRaw)
  const amountUSD =
    Number.isFinite(amountNumber) && amountNumber >= 0
      ? Math.round((amountNumber > 1000 ? amountNumber / 100 : amountNumber) * 100) / 100
      : null

  return {
    type,
    subscriptionId,
    email,
    freemiusUserId,
    freemiusLicenseId,
    freemiusPlanId,
    cycle: cycleRaw ? String(cycleRaw).toLowerCase().slice(0, 20) : null,
    status,
    cancelAtPeriodEnd: normalized.cancelAtPeriodEnd,
    currentPeriodEnd,
    amountUSD,
    currency: String(first(payment.currency, plan.currency) || 'USD').slice(0, 8).toUpperCase(),
  }
}
