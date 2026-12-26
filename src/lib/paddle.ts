import { createHmac, timingSafeEqual } from 'node:crypto'
import { getPaddlePriceIds, getPlanByKey, type BillingCycle, type PlanKey } from '@/lib/plans'

const env = (name: string): string => (process.env[name] || '').trim()

export type BillingProvider = 'freemius' | 'paddle'

export function getBillingProvider(): BillingProvider {
  return env('BILLING_PROVIDER').toLowerCase() === 'paddle' ? 'paddle' : 'freemius'
}

export function paddlePriceIdFor(planKey: PlanKey, cycle: BillingCycle): string | null {
  const id = getPaddlePriceIds()[planKey]?.[cycle]
  return id ? String(id) : null
}

export function resolvePlanByPaddlePriceId(priceId: string | null | undefined): { planKey: PlanKey; cycle: BillingCycle } | null {
  const wanted = String(priceId || '').trim()
  if (!wanted) return null
  const ids = getPaddlePriceIds()
  for (const [planKey, cycles] of Object.entries(ids)) {
    for (const [cycle, id] of Object.entries(cycles)) {
      if (id && String(id) === wanted && getPlanByKey(planKey)?.isPaid) {
        return { planKey: planKey as PlanKey, cycle: cycle as BillingCycle }
      }
    }
  }
  return null
}

export function getPaddleConfig() {
  const environment = env('PADDLE_ENVIRONMENT').toLowerCase() === 'sandbox' ? 'sandbox' : 'production'
  const clientToken = env('PADDLE_CLIENT_TOKEN')
  const apiKey = env('PADDLE_API_KEY')
  const webhookSecret = env('PADDLE_WEBHOOK_SECRET')
  const prices = getPaddlePriceIds()
  const allPricesConfigured = ['flow', 'prime'].every((planKey) =>
    (['monthly', 'annual'] as const).every((cycle) => Boolean(prices[planKey]?.[cycle]))
  )
  return {
    environment,
    clientToken,
    apiKey,
    webhookSecret,
    prices,
    // Don't expose purchases until webhook activation and subscription control
    // are configured as well as the client-side checkout.
    configured: Boolean(clientToken && apiKey && webhookSecret && allPricesConfigured),
  }
}

export function publicPaddleCheckoutConfig() {
  const config = getPaddleConfig()
  const plans: Record<string, Partial<Record<BillingCycle, { planId: string; hostedUrl: null }>>> = {}
  for (const [planKey, cycles] of Object.entries(config.prices)) {
    if (!getPlanByKey(planKey)?.isPaid) continue
    const entry: Partial<Record<BillingCycle, { planId: string; hostedUrl: null }>> = {}
    for (const [cycle, planId] of Object.entries(cycles)) {
      if (planId) entry[cycle as BillingCycle] = { planId, hostedUrl: null }
    }
    plans[planKey] = entry
  }
  return {
    provider: 'paddle' as const,
    configured: config.configured,
    embedded: true,
    productId: null,
    publicKey: null,
    clientToken: config.clientToken || null,
    environment: config.environment,
    portalUrl: null,
    plans,
  }
}

/** Paddle signs `ts:rawBody` with the endpoint secret using HMAC-SHA256. */
export function verifyPaddleSignature(rawBody: string, header: string | null): boolean {
  const secret = getPaddleConfig().webhookSecret
  if (!secret || !header || rawBody.length > 1_000_000) return false
  const parts = header.split(';').map((part) => part.trim())
  const timestamp = parts.find((part) => part.startsWith('ts='))?.slice(3)
  const signatures = parts.filter((part) => part.startsWith('h1=')).map((part) => part.slice(3))
  if (!timestamp || !/^\d+$/.test(timestamp) || signatures.length === 0) return false
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)) > 5) return false
  const expected = createHmac('sha256', secret).update(`${timestamp}:${rawBody}`, 'utf8').digest()
  return signatures.some((signature) => {
    if (!/^[a-f\d]{64}$/i.test(signature)) return false
    const supplied = Buffer.from(signature, 'hex')
    return supplied.length === expected.length && timingSafeEqual(supplied, expected)
  })
}

export async function paddleApiRequest(path: string, init: RequestInit = {}): Promise<Record<string, unknown>> {
  const { apiKey, environment } = getPaddleConfig()
  if (!apiKey) throw new Error('Paddle API is not configured')
  if (!/^\/[a-z0-9_/?=&-]+$/i.test(path)) throw new Error('Invalid Paddle API path')
  const response = await fetch(`${environment === 'sandbox' ? 'https://sandbox-api.paddle.com' : 'https://api.paddle.com'}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error(`Paddle API returned ${response.status}`)
  const payload = await response.json() as Record<string, unknown>
  return payload
}
