import { NextResponse } from 'next/server'
import { parseAnalyticsWindow, requireProductIntelligenceAdmin, validProduct } from '@/lib/product-intelligence/admin'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await requireProductIntelligenceAdmin()
  if (!auth.ok) return auth.response

  const url = new URL(request.url)
  const window = parseAnalyticsWindow(url)
  if (!window) return NextResponse.json({ error: 'Invalid date range' }, { status: 400 })
  const product = validProduct(url.searchParams.get('product')) || 'palama-cowork'
  const rawPlan = url.searchParams.get('plan')
  const plan = rawPlan && ['access', 'flow', 'prime'].includes(rawPlan) ? rawPlan : null
  const span = Date.parse(window.to) - Date.parse(window.from)
  const previous = {
    from: new Date(Date.parse(window.from) - span).toISOString(),
    to: window.from,
  }

  const [currentResult, previousResult] = await Promise.all([
    auth.db.rpc('product_intelligence_report', {
      p_from: window.from, p_to: window.to, p_product: product, p_plan: plan,
    }),
    auth.db.rpc('product_intelligence_report', {
      p_from: previous.from, p_to: previous.to, p_product: product, p_plan: plan,
    }),
  ])
  if (currentResult.error || previousResult.error) {
    console.error('Product Intelligence report failed:', currentResult.error || previousResult.error)
    return NextResponse.json({ error: 'Analytics report unavailable. Apply PALAMA_PRODUCT_INTELLIGENCE_SQL.sql.' }, { status: 503 })
  }
  return NextResponse.json({
    window,
    previousWindow: previous,
    product,
    plan,
    report: currentResult.data || {},
    previous: previousResult.data || {},
    definitions: {
      task_success_rate: 'Completed terminal tasks divided by all terminal tasks.',
      task_failure_rate: 'Error, blocked, unverified, and partial failure terminal tasks divided by all terminal tasks.',
      activation_rate: 'Registered users whose first completed task finished within seven days, divided by registered users old enough to complete that window.',
      retention: 'Users active on the UTC calendar day N after registration divided by users old enough for that cohort day.',
      cost_per_task: 'Recorded model cost in this period divided by tasks created in this period. A null value means the denominator is zero.',
      cost_basis: 'Provider-reported values are actual; all pricing-registry and catalog values are estimates.',
    },
  }, { headers: { 'Cache-Control': 'private, no-store' } })
}
