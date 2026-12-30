import { NextResponse } from 'next/server'
import { isUuid } from '@/lib/security'
import { auditProductIntelligenceAction, requireProductIntelligenceAdmin } from '@/lib/product-intelligence/admin'
import { readBoundedBody } from '@/lib/bounded-body'

export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireProductIntelligenceAdmin()
  if (!auth.ok) return auth.response
  const [alerts, settings] = await Promise.all([
    auth.db.from('product_analytics_alerts').select('*').order('created_at', { ascending: false }).limit(200),
    auth.db.from('product_analytics_alert_settings').select('*').order('setting_key'),
  ])
  if (alerts.error || settings.error) return NextResponse.json({ error: 'Alert data unavailable' }, { status: 503 })
  return NextResponse.json({ alerts: alerts.data || [], settings: settings.data || [] }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function PATCH(request: Request) {
  const auth = await requireProductIntelligenceAdmin()
  if (!auth.ok) return auth.response
  const body = await readBoundedBody(request, 8 * 1024).then((raw) => JSON.parse(raw)).catch(() => null) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Invalid alert update' }, { status: 400 })

  if (body.action === 'acknowledge' && isUuid(body.id)) {
    const { error } = await auth.db.from('product_analytics_alerts').update({
      acknowledged_at: new Date().toISOString(), acknowledged_by: auth.userId,
    }).eq('id', body.id).is('acknowledged_at', null)
    if (!error) await auditProductIntelligenceAction(auth.db, auth.userId, 'alert.acknowledge', body.id, {})
    return error ? NextResponse.json({ error: 'Alert could not be acknowledged' }, { status: 503 }) : NextResponse.json({ ok: true })
  }

  const key = typeof body.setting_key === 'string' ? body.setting_key : ''
  if (!/^[a-z0-9_]{1,64}$/.test(key)) return NextResponse.json({ error: 'Invalid alert setting' }, { status: 400 })
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (typeof body.enabled === 'boolean') update.enabled = body.enabled
  if (body.threshold !== undefined) {
    const threshold = Number(body.threshold)
    if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1_000_000) return NextResponse.json({ error: 'Invalid threshold' }, { status: 400 })
    update.threshold = threshold
  }
  if (body.severity && ['low', 'moderate', 'high', 'critical'].includes(String(body.severity))) update.severity = body.severity
  if (body.operator && ['gt', 'gte', 'lt', 'lte'].includes(String(body.operator))) update.operator = body.operator
  if (body.window_minutes !== undefined) {
    const value = Number(body.window_minutes)
    if (!Number.isInteger(value) || value < 5 || value > 10080) return NextResponse.json({ error: 'Invalid alert window' }, { status: 400 })
    update.window_minutes = value
  }
  if (body.cooldown_minutes !== undefined) {
    const value = Number(body.cooldown_minutes)
    if (!Number.isInteger(value) || value < 5 || value > 43200) return NextResponse.json({ error: 'Invalid alert cooldown' }, { status: 400 })
    update.cooldown_minutes = value
  }
  const { error } = await auth.db.from('product_analytics_alert_settings').update(update).eq('setting_key', key)
  if (!error) await auditProductIntelligenceAction(auth.db, auth.userId, 'alert.settings.update', key, {
    threshold: update.threshold === undefined ? null : Number(update.threshold),
    enabled: update.enabled === undefined ? null : Boolean(update.enabled),
    severity: update.severity === undefined ? null : String(update.severity),
  })
  return error ? NextResponse.json({ error: 'Alert setting could not be updated' }, { status: 503 }) : NextResponse.json({ ok: true })
}

export async function POST() {
  const auth = await requireProductIntelligenceAdmin()
  if (!auth.ok) return auth.response
  const settingsResult = await auth.db.from('product_analytics_alert_settings').select('*').eq('enabled', true)
  if (settingsResult.error) return NextResponse.json({ error: 'Alert settings unavailable' }, { status: 503 })

  const checkedAt = new Date()
  let created = 0
  for (const setting of settingsResult.data || []) {
    const from = new Date(checkedAt.getTime() - Number(setting.window_minutes) * 60_000).toISOString()
    const window = { from, to: checkedAt.toISOString() }
    const report = await auth.db.rpc('product_intelligence_report', {
      p_from: window.from, p_to: window.to, p_product: 'palama-cowork', p_plan: null,
    })
    if (report.error) return NextResponse.json({ error: 'Alert evaluation unavailable' }, { status: 503 })
    const summary = report.data?.summary || {}
    let observed: number | null = null
    if (setting.metric === 'failure_rate') observed = summary.failure_rate === null ? null : Number(summary.failure_rate)
    if (setting.metric === 'success_rate') observed = summary.success_rate === null ? null : Number(summary.success_rate)
    if (setting.metric === 'activation_rate') observed = summary.activation_rate === null ? null : Number(summary.activation_rate)
    if (setting.metric === 'cost_per_task') observed = summary.cost_per_task_usd === null ? null : Number(summary.cost_per_task_usd)
    if (setting.metric === 'model_error_rate') observed = summary.model_error_rate === null ? null : Number(summary.model_error_rate)
    if (setting.metric === 'inactive_users') observed = summary.inactive_users === null ? null : Number(summary.inactive_users)
    if (setting.metric === 'payment_failures') observed = Number(summary.payment_failures || 0)
    if (setting.metric === 'timeout_rate') observed = summary.timeout_rate === null ? null : Number(summary.timeout_rate)
    if (observed === null || !Number.isFinite(observed)) continue
    const threshold = Number(setting.threshold)
    const triggered = setting.operator === 'gt' ? observed > threshold
      : setting.operator === 'gte' ? observed >= threshold
      : setting.operator === 'lt' ? observed < threshold : observed <= threshold
    if (!triggered) continue

    const cooldown = Math.max(5, Number(setting.cooldown_minutes) || 60) * 60_000
    const dedupeKey = `${setting.setting_key}:${Math.floor(checkedAt.getTime() / cooldown)}`
    const { data, error } = await auth.db.from('product_analytics_alerts').upsert({
      product_key: 'palama-cowork', setting_key: setting.setting_key, dedupe_key: dedupeKey,
      title: setting.title, severity: setting.severity, metric: setting.metric,
      observed_value: observed, threshold, details: { window, operator: setting.operator },
    }, { onConflict: 'dedupe_key', ignoreDuplicates: true }).select('id')
    if (error) return NextResponse.json({ error: 'Alert could not be recorded' }, { status: 503 })
    if (data?.length) created += data.length
  }
  await auditProductIntelligenceAction(auth.db, auth.userId, 'alerts.evaluate', 'alert-settings', { created })
  return NextResponse.json({ created })
}
