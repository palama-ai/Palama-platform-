import { NextResponse } from 'next/server'
import { parseAnalyticsWindow, requireProductIntelligenceAdmin, validProduct } from '@/lib/product-intelligence/admin'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await requireProductIntelligenceAdmin()
  if (!auth.ok) return auth.response
  const url = new URL(request.url)
  const window = parseAnalyticsWindow(url)
  if (!window) return NextResponse.json({ error: 'Invalid date range' }, { status: 400 })
  const page = Math.max(0, Math.min(100_000, Number.parseInt(url.searchParams.get('page') || '0', 10) || 0))
  const pageSize = Math.max(1, Math.min(100, Number.parseInt(url.searchParams.get('page_size') || '50', 10) || 50))
  const product = validProduct(url.searchParams.get('product')) || 'palama-cowork'
  const rawPlan = url.searchParams.get('plan')
  const plan = rawPlan && ['access', 'flow', 'prime'].includes(rawPlan) ? rawPlan : null
  const search = (url.searchParams.get('search') || '').trim().slice(0, 80) || null
  const { data, error } = await auth.db.rpc('product_intelligence_users', {
    p_from: window.from,
    p_to: window.to,
    p_product: product,
    p_plan: plan,
    p_search: search,
    p_limit: pageSize,
    p_offset: page * pageSize,
  })
  if (error) {
    console.error('Product Intelligence user list failed:', error)
    return NextResponse.json({ error: 'User intelligence unavailable. Apply the Product Intelligence SQL migration.' }, { status: 503 })
  }
  return NextResponse.json({ items: data?.items || [], total: data?.total || 0, page, pageSize }, {
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
