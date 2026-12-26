import { resolveBillingUser } from '@/lib/billing-auth'
import { getAdminClient } from '@/lib/token-usage'
import { getEntitlement, invalidateEntitlement, isPaidEntitlement } from '@/lib/billing'
import { checkRateLimit } from '@/lib/security'
import { readBoundedBody } from '@/lib/bounded-body'
import { paddleApiRequest } from '@/lib/paddle'

export async function POST(request: Request) {
  const fail = (status: number) => Response.json({ confirmed: false }, { status })
  const origin = request.headers.get('origin')
  if (!origin || origin !== new URL(request.url).origin || request.headers.get('x-palama-action') !== 'cancel-renewal') return fail(403)
  const user = await resolveBillingUser(request)
  if (!user?.email_confirmed_at || !user.email) return fail(401)
  const body = await readBoundedBody(request, 1024).then(JSON.parse).catch(() => null)
  if (body?.confirmed !== true || typeof body?.subscriptionId !== 'string') return fail(400)
  if (!(await checkRateLimit('cancel:' + user.id, 5, 60000)).allowed) return fail(429)
  invalidateEntitlement(user.id)
  const plan = await getEntitlement(user.id)
  const ref = plan.subscriptionId
  if (!ref || ref !== body.subscriptionId || !isPaidEntitlement(plan) || plan.planKey !== body.plan ||
      plan.cycle === 'lifetime') return fail(409)
  const db = await getAdminClient()
  if (!db) return fail(503)
  // Legacy renewals must remain manageable before the Paddle migration runs.
  const isPaddle = ref.startsWith('paddle:')
  const { data, error } = await db.from('user_subscriptions')
    .select('email,freemius_user_id,freemius_license_id,freemius_plan_id,cancel_at_period_end')
    .eq('subscription_id',ref).eq('user_id',user.id).eq('plan_key',plan.planKey).maybeSingle()
  if (error || !data || data.email?.trim().toLowerCase() !== user.email.trim().toLowerCase()) return fail(403)
  if (data.cancel_at_period_end) return Response.json({ confirmed: true, end: plan.currentPeriodEnd })

  if (isPaddle) {
    const paddleId = ref.slice('paddle:'.length)
    if (!/^sub_[a-z\d]{20,40}$/i.test(paddleId)) return fail(409)
    try {
      const response = await paddleApiRequest(`/subscriptions/${paddleId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ effective_from: 'next_billing_period' }),
      })
      const sub = response.data as Record<string, any> | undefined
      if (sub?.id !== paddleId || String(sub?.scheduled_change?.action || '').toLowerCase() !== 'cancel') return fail(502)
      const end = String(sub?.scheduled_change?.effective_at || plan.currentPeriodEnd || '') || null
      const update = await db.from('user_subscriptions').update({
        cancel_at_period_end: true,
        current_period_end: end,
        status: end && Date.parse(end) > Date.now() ? 'active' : plan.status,
        updated_at: new Date().toISOString(),
      }).eq('subscription_id', ref).eq('user_id', user.id).eq('billing_provider', 'paddle')
        .in('status', ['active', 'trialing', 'past_due']).select('subscription_id').maybeSingle()
      const syncing = Boolean(update.error || !update.data)
      invalidateEntitlement(user.id)
      return Response.json({ confirmed: true, end, syncing })
    } catch {
      return fail(502)
    }
  }

  const token = process.env.FREEMIUS_API_KEY?.trim()
  const product = process.env.FREEMIUS_PRODUCT_ID?.trim()
  if (!token || !product || !/^\d+$/.test(product)) return fail(503)
  const api = async (path:string, method='GET') => {
    const response = await fetch('https://api.freemius.com/v1/products/' + product + '/' + path + '.json', {
      method, headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
      redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) throw Error('Freemius unavailable')
    return response.json()
  }
  try {
    const license = String(data.freemius_license_id || '')
    const sub = /^fs:[1-9]\d*$/.test(ref) ? await api('subscriptions/' + ref.slice(3)) :
      /^[1-9]\d*$/.test(license) && ref === 'lic:' + license ? await api('licenses/' + license + '/subscription') : null
    if (!sub || !/^[1-9]\d*$/.test(String(sub.id)) ||
        (ref.startsWith('fs:') && 'fs:' + sub.id !== ref) ||
        (license && String(sub.license_id) !== license) ||
        (data.freemius_user_id && String(sub.user_id) !== String(data.freemius_user_id)) ||
        (data.freemius_plan_id && String(sub.plan_id) !== String(data.freemius_plan_id))) return fail(409)
    const trial = plan.status === 'trialing'
    if (!trial && Date.parse(sub.trial_ends) > Date.now()) return fail(409)
    const end = trial ? null : plan.currentPeriodEnd || sub.next_payment || null
    if (!trial && (!end || !Number.isFinite(Date.parse(end)))) return fail(409)
    const result = sub.canceled_at ? sub : await api('subscriptions/' + sub.id, 'DELETE')
    if (String(result.id) !== String(sub.id) || !result.canceled_at) return fail(502)
    const update = await db.from('user_subscriptions').update({
      cancel_at_period_end: true, current_period_end: end,
      status: end && Date.parse(end) > Date.now() ? 'active' : 'cancelled',
      updated_at: new Date().toISOString(),
    }).eq('subscription_id',ref).eq('user_id',user.id).eq('plan_key',plan.planKey)
      .in('status',['active','trialing','past_due']).select('subscription_id').maybeSingle()
    let syncing = Boolean(update.error || !update.data)
    if (!syncing && license && ref.startsWith('fs:')) {
      const alias = await db.from('user_subscriptions').update({ status: 'cancelled', cancel_at_period_end: false })
        .eq('user_id', user.id).eq('subscription_id', 'lic:' + license).eq('freemius_license_id', license)
        .in('status', ['active','trialing','past_due'])
      syncing = Boolean(alias.error)
    }
    invalidateEntitlement(user.id)
    return Response.json({ confirmed: true, end, syncing })
  } catch { return fail(502) }
}
