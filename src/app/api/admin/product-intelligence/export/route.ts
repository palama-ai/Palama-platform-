import { NextResponse } from 'next/server'
import { isUuid } from '@/lib/security'
import { auditProductIntelligenceAction, csvEscape, parseAnalyticsWindow, requireProductIntelligenceAdmin, validProduct } from '@/lib/product-intelligence/admin'

export const dynamic = 'force-dynamic'
const TERMINAL_STATUSES = ['pending', 'running', 'waiting', 'complete', 'cancelled', 'error', 'blocked', 'not_verified', 'partial_failure']
const TASK_STAGES = ['understanding', 'planning', 'tool_selection', 'execution', 'browser_interaction', 'recovery', 'verification', 'final_output']
const ERROR_CATEGORIES = ['execution', 'blocked', 'not_verified', 'timeout']

export async function GET(request: Request) {
  const auth = await requireProductIntelligenceAdmin()
  if (!auth.ok) return auth.response
  const url = new URL(request.url)
  const window = parseAnalyticsWindow(url)
  if (!window) return NextResponse.json({ error: 'Invalid date range' }, { status: 400 })
  const kind = ['tasks', 'model_usage', 'overview'].includes(url.searchParams.get('kind') || '') ? url.searchParams.get('kind')! : 'tasks'
  const format = url.searchParams.get('format') === 'json' ? 'json' : 'csv'
  const product = validProduct(url.searchParams.get('product')) || 'palama-cowork'
  const planRaw = url.searchParams.get('plan')
  const plan = planRaw && ['access', 'flow', 'prime'].includes(planRaw) ? planRaw : null

  let rows: Record<string, unknown>[] = []
  if (kind === 'overview') {
    const { data, error } = await auth.db.rpc('product_intelligence_report', {
      p_from: window.from, p_to: window.to, p_product: product, p_plan: plan,
    })
    if (error) return NextResponse.json({ error: 'Report export unavailable' }, { status: 503 })
    rows = Object.entries(data?.summary || {}).map(([metric, value]) => ({ metric, value }))
  } else {
    const userId = url.searchParams.get('user_id') || ''
    const status = url.searchParams.get('status') || ''
    const stage = url.searchParams.get('stage') || ''
    const errorCategory = url.searchParams.get('error_category') || ''
    const model = (url.searchParams.get('model') || '').slice(0, 160)
    const agentVersion = (url.searchParams.get('agent_version') || '').slice(0, 80)
    const search = (url.searchParams.get('search') || '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80)
    const optionalNonNegative = (raw: string | null) => {
      if (raw === null || raw.trim() === '') return null
      const value = Number(raw)
      return Number.isFinite(value) && value >= 0 ? value : null
    }
    const functionName = kind === 'model_usage' ? 'product_intelligence_model_usage' : 'product_intelligence_tasks'
    for (let offset = 0; offset < 50_000; offset += 100) {
      const params = kind === 'model_usage' ? {
        p_from: window.from, p_to: window.to, p_product: product, p_plan: plan,
        p_status: ['success', 'error'].includes(status) ? status : null,
        p_user_id: isUuid(userId) ? userId : null, p_model: model || null, p_search: search || null,
        p_limit: 100, p_offset: offset,
      } : {
        p_from: window.from, p_to: window.to, p_product: product, p_plan: plan,
        p_status: TERMINAL_STATUSES.includes(status) ? status : null,
        p_stage: TASK_STAGES.includes(stage) ? stage : null,
        p_error_category: ERROR_CATEGORIES.includes(errorCategory) ? errorCategory : null,
        p_user_id: isUuid(userId) ? userId : null, p_model: model || null, p_agent_version: agentVersion || null, p_search: search || null,
        p_min_duration_ms: optionalNonNegative(url.searchParams.get('min_duration_ms')) === null ? null : Math.floor(optionalNonNegative(url.searchParams.get('min_duration_ms'))!),
        p_max_duration_ms: optionalNonNegative(url.searchParams.get('max_duration_ms')) === null ? null : Math.floor(optionalNonNegative(url.searchParams.get('max_duration_ms'))!),
        p_min_cost_usd: optionalNonNegative(url.searchParams.get('min_cost_usd')),
        p_max_cost_usd: optionalNonNegative(url.searchParams.get('max_cost_usd')),
        p_limit: 100, p_offset: offset,
        p_sort_by: ['created_at', 'duration_ms', 'cost', 'task_id'].includes(url.searchParams.get('sort_by') || '') ? url.searchParams.get('sort_by') : 'created_at',
        p_sort_direction: url.searchParams.get('sort_direction') === 'asc' ? 'asc' : 'desc',
      }
      const { data, error } = await auth.db.rpc(functionName, params)
      if (error) return NextResponse.json({ error: 'Filtered export unavailable' }, { status: 503 })
      const batch = data?.items || []
      rows.push(...batch)
      if (batch.length < 100) break
      if (offset === 49_900) return NextResponse.json({ error: 'Export exceeds the 50,000 row limit; narrow the date range or filters.' }, { status: 413 })
    }
  }

  const auditOk = await auditProductIntelligenceAction(auth.db, auth.userId, 'export', kind, {
    format, product, from: window.from, to: window.to, rows: rows.length,
  })
  if (!auditOk) return NextResponse.json({ error: 'Export audit could not be recorded' }, { status: 503 })

  if (format === 'json') {
    return NextResponse.json({ kind, window, product, count: rows.length, data: rows }, {
      headers: { 'Content-Disposition': `attachment; filename="palama-${kind}-${window.from.slice(0, 10)}-${window.to.slice(0, 10)}.json"`, 'Cache-Control': 'private, no-store' },
    })
  }
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))].sort()
  const csv = [columns.map(csvEscape).join(','), ...rows.map((row) => columns.map((key) => csvEscape(row[key])).join(','))].join('\r\n')
  return new Response(`\uFEFF${csv}`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="palama-${kind}-${window.from.slice(0, 10)}-${window.to.slice(0, 10)}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
