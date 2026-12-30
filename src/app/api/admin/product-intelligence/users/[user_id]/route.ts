import { NextResponse } from 'next/server'
import { isUuid } from '@/lib/security'
import { auditProductIntelligenceAction, parseAnalyticsWindow, requireProductIntelligenceAdmin, validProduct } from '@/lib/product-intelligence/admin'
import { readBoundedBody } from '@/lib/bounded-body'

export const dynamic = 'force-dynamic'

export async function GET(request: Request, context: { params: Promise<{ user_id: string }> }) {
  const auth = await requireProductIntelligenceAdmin()
  if (!auth.ok) return auth.response
  const { user_id: userId } = await context.params
  if (!isUuid(userId)) return NextResponse.json({ error: 'Invalid user identifier' }, { status: 400 })
  const url = new URL(request.url)
  const window = parseAnalyticsWindow(url)
  if (!window) return NextResponse.json({ error: 'Invalid date range' }, { status: 400 })
  const product = validProduct(url.searchParams.get('product')) || 'palama-cowork'
  const [userResult, tasks, modelUsage, feedback] = await Promise.all([
    auth.db.rpc('product_intelligence_users', {
      p_from: window.from, p_to: window.to, p_product: product, p_plan: null,
      p_search: userId, p_limit: 1, p_offset: 0,
    }),
    auth.db.from('product_analytics_tasks')
      .select('task_id,session_id,status,model,agent_version,created_at,completed_at,duration_ms,steps_executed,tool_calls,error_code,error_category')
      .eq('product_key', product).eq('user_id', userId).gte('created_at', window.from).lt('created_at', window.to)
      .order('created_at', { ascending: false }).limit(100),
    auth.db.from('product_model_usage')
      .select('request_id,task_id,provider,model,input_tokens,output_tokens,latency_ms,status,cost_usd,cost_basis,created_at')
      .eq('product_key', product).eq('user_id', userId).gte('created_at', window.from).lt('created_at', window.to)
      .order('created_at', { ascending: false }).limit(200),
    auth.db.from('product_feedback')
      .select('id,task_id,source,rating,category,message,priority,status,contacted,internal_notes,created_at,updated_at')
      .eq('product_key', product).eq('user_id', userId).order('created_at', { ascending: false }).limit(100),
  ])
  if (userResult.error || tasks.error || modelUsage.error || feedback.error) {
    return NextResponse.json({ error: 'User detail data unavailable' }, { status: 503 })
  }
  const user = (userResult.data?.items || []).find((row: { user_id: string }) => row.user_id === userId)
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })
  return NextResponse.json({ user, tasks: tasks.data || [], modelUsage: modelUsage.data || [], feedback: feedback.data || [] }, {
    headers: { 'Cache-Control': 'private, no-store' },
  })
}

export async function PATCH(request: Request, context: { params: Promise<{ user_id: string }> }) {
  const auth = await requireProductIntelligenceAdmin()
  if (!auth.ok) return auth.response
  const { user_id: userId } = await context.params
  if (!isUuid(userId)) return NextResponse.json({ error: 'Invalid user identifier' }, { status: 400 })
  const body = await readBoundedBody(request, 4 * 1024).then((raw) => JSON.parse(raw)).catch(() => null) as Record<string, unknown> | null
  if (!body || typeof body.is_internal !== 'boolean') return NextResponse.json({ error: 'Expected an internal-account flag' }, { status: 400 })
  const product = validProduct(typeof body.product_key === 'string' ? body.product_key : null) || 'palama-cowork'
  const reason = typeof body.reason === 'string' ? body.reason.trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 240) : ''
  const { error } = await auth.db.from('product_analytics_user_flags').upsert({
    product_key: product,
    user_id: userId,
    is_internal: body.is_internal,
    reason,
    updated_by: auth.userId,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'product_key,user_id' })
  if (error) return NextResponse.json({ error: 'Analytics exclusion flag could not be updated' }, { status: 503 })
  const auditOk = await auditProductIntelligenceAction(auth.db, auth.userId, 'user.analytics_exclusion.update', userId, {
    product, is_internal: body.is_internal, reason,
  })
  if (!auditOk) return NextResponse.json({ error: 'Audit record could not be written' }, { status: 503 })
  return NextResponse.json({ user_id: userId, product_key: product, analytics_excluded: body.is_internal })
}
