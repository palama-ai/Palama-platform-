import { Freemius } from '@freemius/sdk'

type Purchase = {
  subscription_id: string
  freemius_license_id: number | string | null
  email: string | null
}

export async function upgradeLink(
  purchase: Purchase,
  email: string,
  planId: string,
  cycle: 'monthly' | 'annual',
) {
  if (!email || purchase.email?.trim().toLowerCase() !== email.trim().toLowerCase()) {
    throw new Error('Billing identity not verified')
  }
  const apiKey = process.env.FREEMIUS_API_KEY?.trim()
  const secretKey = (process.env.FREEMIUS_SECRET_KEY || process.env.FREEMIUS_WEBHOOK_SECRET)?.trim()
  const productId = process.env.FREEMIUS_PRODUCT_ID?.trim()
  const publicKey = process.env.FREEMIUS_PUBLIC_KEY?.trim()
  if (!apiKey || !secretKey || !productId || !publicKey) throw new Error('Missing upgrade configuration')

  const sdk = new Freemius({ apiKey, secretKey, productId, publicKey })
  let licenseId = String(purchase.freemius_license_id || '')
  // Older webhook rows may have recorded only the subscription ID.
  if (!licenseId && /^fs:[1-9]\d*$/.test(purchase.subscription_id)) {
    const subscription = await sdk.api.subscription.retrieve(purchase.subscription_id.slice(3))
    licenseId = String(subscription?.license_id || '')
  }
  if (!/^[1-9]\d*$/.test(licenseId)) throw new Error('Missing license')
  const checkout = await sdk.checkout.create({ licenseId, planId, withRecommendation: false })
  const link = new URL(checkout.setBillingCycle(cycle).getLink())
  if (link.origin !== 'https://checkout.freemius.com' || !link.searchParams.get('authorization') ||
      link.searchParams.get('license_id') !== licenseId || link.searchParams.get('plan_id') !== planId) {
    throw new Error('Invalid upgrade checkout')
  }
  return link.href
}
