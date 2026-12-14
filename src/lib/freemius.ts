import { createHmac } from 'node:crypto'
import {
  safeEqualHex,
  verifyFreemiusSignature as verifyWebhookSignature,
} from '@/lib/freemius-signature'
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
    url.searchParams.set('billing_cycle', options.cycle)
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

/**
 * Verify a Freemius webhook with the configured secret as the default.
 * The accepted proofs (HMAC signature header, shared-secret header, or the
 * shared secret in the URL) live in freemius-signature.ts — Freemius's
 * "New Webhook" form has no signing field, so the URL token is the practical
 * path. Fail-closed when no secret is configured; a wrong signature header is
 * a hard failure and can never be downgraded to the URL token.
 */
export function verifyFreemiusSignature(
  rawBody: string,
  headers: Headers,
  secret = getFreemiusConfig().webhookSecret,
  requestUrl?: string | URL | null
): { ok: boolean; reason?: string } {
  return verifyWebhookSignature(rawBody, headers, secret, requestUrl)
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
