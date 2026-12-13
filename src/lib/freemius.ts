import { createHmac, timingSafeEqual } from 'node:crypto'
import {
  getFreemiusPlanIds,
  getPlanByKey,
  type BillingCycle,
  type PlanKey,
} from '@/lib/plans'

/**
 * Freemius integration primitives: environment config, hosted-checkout URLs,
 * webhook signature verification and short-lived claim tokens.
 *
 * Nothing here calls the Freemius API. Entitlements are driven by webhooks and
 * by the license claim endpoint, so a Freemius outage can never hand out a
 * plan, and an unverifiable webhook is always rejected.
 */

const env = (name: string): string => (process.env[name] || '').trim()

export type FreemiusConfig = {
  productId: string
  publicKey: string
  planIds: Record<string, Partial<Record<BillingCycle, string>>>
  checkoutUrlTemplate: string
  webhookSecret: string
  portalUrl: string | null
  configured: boolean
  embedded: boolean
}

export function getFreemiusConfig(): FreemiusConfig {
  const productId = env('FREEMIUS_PRODUCT_ID')
  const publicKey = env('FREEMIUS_PUBLIC_KEY')
  return {
    productId,
    publicKey,
    planIds: getFreemiusPlanIds(),
    checkoutUrlTemplate:
      env('FREEMIUS_CHECKOUT_URL_TEMPLATE') ||
      'https://checkout.freemius.com/product/{product_id}/plan/{plan_id}/',
    webhookSecret: env('FREEMIUS_WEBHOOK_SECRET'),
    portalUrl: env('FREEMIUS_PORTAL_URL') || null,
    configured: Boolean(productId && publicKey),
    // The approved flow is Freemius's embedded checkout on /pricing, with the
    // hosted page as the fallback when the SDK cannot load.
    embedded: env('FREEMIUS_EMBEDDED_CHECKOUT') !== '0',
  }
}

export function freemiusPlanIdFor(planKey: PlanKey, cycle: BillingCycle): string | null {
  const ids = getFreemiusPlanIds()[planKey]
  const id = ids?.[cycle]
  return id ? String(id) : null
}

/** Hosted checkout URL, used as fallback and by the desktop "open in browser" flow. */
export function buildHostedCheckoutUrl(options: {
  planKey: PlanKey
  cycle: BillingCycle
  email?: string | null
}): string | null {
  const { productId, checkoutUrlTemplate } = getFreemiusConfig()
  const planId = freemiusPlanIdFor(options.planKey, options.cycle)
  if (!productId || !planId) return null

  const base = checkoutUrlTemplate
    .replace('{product_id}', encodeURIComponent(productId))
    .replace('{plan_id}', encodeURIComponent(planId))

  try {
    const url = new URL(base)
    if (options.email) url.searchParams.set('user_email', options.email)
    url.searchParams.set('currency', 'USD')
    return url.toString()
  } catch {
    return base
  }
}

/** Public checkout config safe to send to the browser (ids only, no secrets). */
export function publicCheckoutConfig() {
  const config = getFreemiusConfig()
  const plans: Record<
    string,
    Partial<Record<BillingCycle, { planId: string; hostedUrl: string | null }>>
  > = {}

  for (const [planKey, cycles] of Object.entries(config.planIds)) {
    const plan = getPlanByKey(planKey)
    if (!plan?.isPaid) continue
    const entry: Partial<Record<BillingCycle, { planId: string; hostedUrl: string | null }>> = {}
    for (const [cycle, planId] of Object.entries(cycles)) {
      if (!planId) continue
      entry[cycle as BillingCycle] = {
        planId: String(planId),
        hostedUrl: buildHostedCheckoutUrl({
          planKey: planKey as PlanKey,
          cycle: cycle as BillingCycle,
        }),
      }
    }
    if (Object.keys(entry).length > 0) plans[planKey] = entry
  }

  return {
    configured: config.configured,
    embedded: config.embedded,
    productId: config.productId || null,
    publicKey: config.publicKey || null,
    portalUrl: config.portalUrl,
    plans,
  }
}

function safeEqualHex(a: string, b: string): boolean {
  const left = Buffer.from(a.trim().toLowerCase(), 'utf8')
  const right = Buffer.from(b.trim().toLowerCase(), 'utf8')
  if (left.length !== right.length || left.length === 0) return false
  try {
    return timingSafeEqual(left, right)
  } catch {
    return false
  }
}

/**
 * Verify a Freemius webhook.
 *
 * Accepted proofs (in order):
 *   1. HMAC-SHA256 hex of the raw body in x-freemius-signature / x-signature /
 *      x-hub-signature-256, computed with FREEMIUS_WEBHOOK_SECRET.
 *   2. A plain shared-secret header (x-palama-webhook-secret) equal to
 *      FREEMIUS_WEBHOOK_SECRET — useful when the dashboard only lets you set a
 *      custom header.
 *
 * With no secret configured every webhook is rejected: an unsigned payment
 * event must never be able to grant a plan.
 */
export function verifyFreemiusSignature(
  rawBody: string,
  headers: Headers,
  secret = getFreemiusConfig().webhookSecret
): { ok: boolean; reason?: string } {
  if (!secret) return { ok: false, reason: 'webhook_secret_not_configured' }

  const direct = (headers.get('x-palama-webhook-secret') || '').trim()
  if (direct && safeEqualHex(direct, secret)) return { ok: true }

  const signature = (
    headers.get('x-freemius-signature') ||
    headers.get('x-signature') ||
    headers.get('x-hub-signature-256') ||
    ''
  )
    .trim()
    .replace(/^sha256=/i, '')

  if (!signature) return { ok: false, reason: 'missing_signature' }

  const expected = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')
  return safeEqualHex(expected, signature)
    ? { ok: true }
    : { ok: false, reason: 'bad_signature' }
}

/** Secret used to sign desktop→web claim tokens; never leaves the server. */
function claimSecret(): string {
  return env('BILLING_CLAIM_SECRET') || env('INTERNAL_API_KEY')
}

export type ClaimTokenPayload = {
  userId: string
  email: string | null
  exp: number
}

function base64UrlEncode(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64url')
}

/**
 * Short-lived token that lets a logged-in desktop user open /pricing in a
 * browser and still have the purchase bound to their account, even though the
 * browser has no Supabase session for them.
 */
export function signClaimToken(userId: string, email: string | null, ttlSeconds = 900): string | null {
  const secret = claimSecret()
  if (!secret || !userId) return null
  const payload: ClaimTokenPayload = {
    userId,
    email: email || null,
    exp: Math.floor(Date.now() / 1000) + Math.max(60, ttlSeconds),
  }
  const body = base64UrlEncode(JSON.stringify(payload))
  const sig = createHmac('sha256', secret).update(body, 'utf8').digest('base64url')
  return `${body}.${sig}`
}

export function verifyClaimToken(token: string | null | undefined): ClaimTokenPayload | null {
  const secret = claimSecret()
  const raw = String(token || '').trim()
  if (!secret || !raw.includes('.')) return null
  const [body, sig] = raw.split('.')
  if (!body || !sig) return null

  const expected = createHmac('sha256', secret).update(body, 'utf8').digest('base64url')
  if (!safeEqualHex(sig, expected)) return null

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as ClaimTokenPayload
    if (!parsed?.userId || !Number.isFinite(parsed.exp) || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}
