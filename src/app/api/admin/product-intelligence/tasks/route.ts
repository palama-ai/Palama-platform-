import { NextResponse } from 'next/server'
import { isUuid } from '@/lib/security'
import { parseAnalyticsWindow, requireProductIntelligenceAdmin, validProduct } from '@/lib/product-intelligence/admin'

export const dynamic = 'force-dynamic'
const STATUSES = ['pending', 'running', 'waiting', 'complete', 'cancelled', 'error', 'blocked', 'not_verified', 'partial_failure']
const STAGES = ['understanding', 'planning', 'tool_selection', 'execution', 'browser_interaction', 'recovery', 'verification', 'final_output']
const ERROR_CATEGORIES = ['execution', 'blocked', 'not_verified', 'timeout']

export async function GET(request: Request) {
  const auth = await requireProductIntelligenceAdmin()
  if (!auth.ok) return auth.response
  const url = new URL(request.url)
  const window = parseAnalyticsWindow(url)
  if (!window) return NextResponse.json({ error: 'Invalid date range' }, { status: 400 })

  const page = Math.max(0, Math.min(100_000, Number.parseInt(url.searchParams.get('page') || '0', 10) || 0))
  const pageSize = Math.max(1, Math.min(100, Number.parseInt(url.searchParams.get('page_size') || '25', 10) || 25))
  const product = validProduct(url.searchParams.get('product')) || 'palama-cowork'
  const status = url.searchParams.get('status') || ''
  const stage = url.searchParams.get('stage') || ''
  const errorCategory = url.searchParams.get('error_category') || ''
  const userId = url.searchParams.get('user_id') || ''
  const model = (url.searchParams.get('model') || '').trim().slice(0, 160)
  const agentVersion = (url.searchParams.get('agent_version') || '').trim().slice(0, 80)
  const search = (url.searchParams.get('search') || '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80)
  const optionalNonNegative = (raw: string | null) => {
    if (raw === null || raw.trim() === '') return null
    const value = Number(raw)
    return Number.isFinite(value) && value >= 0 ? value : null
  }
  const minDuration = optionalNonNegative(url.searchParams.get('min_duration_ms'))
  const maxDuration = optionalNonNegative(url.searchParams.get('max_duration_ms'))
  const minCost = optionalNonNegative(url.searchParams.get('min_cost_usd'))
  const maxCost = optionalNonNegative(url.searchParams.get('max_cost_usd'))
  const planRaw = url.searchParams.get('plan')
  const plan = planRaw && ['access', 'flow', 'prime'].includes(planRaw) ? planRaw : null
  const sortByRaw = url.searchParams.get('sort_by') || ''
  const sortBy = ['created_at', 'duration_ms', 'cost', 'task_id'].includes(sortByRaw) ? sortByRaw : 'created_at'
  const sortDirection = url.searchParams.get('sort_direction') === 'asc' ? 'asc' : 'desc'
  const { data, error } = await auth.db.rpc('product_intelligence_tasks', {
    p_from: window.from,
    p_to: window.to,
    p_product: product,
    p_plan: plan,
    p_status: STATUSES.includes(status) ? status : null,
    p_stage: STAGES.includes(stage) ? stage : null,
    p_error_category: ERROR_CATEGORIES.includes(errorCategory) ? errorCategory : null,
    p_user_id: isUuid(userId) ? userId : null,
    p_model: model || null,
    p_agent_version: agentVersion || null,
    p_search: search || null,
    p_min_duration_ms: minDuration === null ? null : Math.floor(minDuration),
    p_max_duration_ms: maxDuration === null ? null : Math.floor(maxDuration),
    p_min_cost_usd: minCost,
    p_max_cost_usd: maxCost,
    p_limit: pageSize,
    p_offset: page * pageSize,
    p_sort_by: sortBy,
    p_sort_direction: sortDirection,
  })
  if (error) {
    console.error('Product Intelligence task list failed:', error)
    return NextResponse.json({ error: 'Task analytics unavailable. Apply PALAMA_PRODUCT_INTELLIGENCE_SQL.sql.' }, { status: 503 })
  }
  return NextResponse.json({ items: data?.items || [], page, pageSize, total: data?.total || 0, window, product, plan }, {
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
