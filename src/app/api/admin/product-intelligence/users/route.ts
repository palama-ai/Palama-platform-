import { NextResponse } from 'next/server'
import { parseAnalyticsWindow, requireProductIntelligenceAdmin, validProduct } from '@/lib/product-intelligence/admin'

export const dynamic = 'force-dynamic'

type Account = { user_id: string; email?: string | null; registered_at: string }
const alphabet = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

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
  const sort = url.searchParams.get('sort')
  const alphabetical = sort === 'az' || sort === 'za'
  const offset = page * pageSize
  const load = async (start: number, limit: number) => {
    const { data, error } = await auth.db.rpc('product_intelligence_users', {
      p_from: window.from, p_to: window.to, p_product: product, p_plan: plan, p_search: search,
      p_limit: limit, p_offset: start,
    }).abortSignal(request.signal)
    if (error || !Array.isArray(data?.items) || !Number.isSafeInteger(data.total)) throw new Error('Accounts unavailable')
    return data as { items: Account[]; total: number }
  }
  try {
    // The deployed RPC selects the newest accounts first, in batches of at most 100.
    const first = await load(alphabetical || sort === 'oldest' ? 0 : offset, alphabetical ? 100 : pageSize)
    const total = first.total
    let items = first.items
    if (offset >= total) {
      items = []
    } else if (alphabetical) {
      // Rank across all filtered batches, keeping only the prefix needed for this page.
      const compare = (a: Account, b: Account) => {
        if (!a.email || !b.email) return Number(!a.email) - Number(!b.email) || a.user_id.localeCompare(b.user_id)
        return (sort === 'az' ? 1 : -1) * alphabet.compare(a.email, b.email) || a.user_id.localeCompare(b.user_id)
      }
      items.sort(compare)
      for (let start = 100; start < total; start += 100) {
        const batch = await load(start, 100)
        items = items.concat(batch.items).sort(compare).slice(0, offset + pageSize)
      }
      items = items.slice(offset, offset + pageSize)
    } else {
      if (sort === 'oldest') {
        const start = Math.max(0, total - offset - pageSize)
        const limit = Math.min(pageSize, total - offset)
        if (start !== 0 || limit !== items.length) items = (await load(start, limit)).items
      }
      const direction = sort === 'oldest' ? 1 : -1
      items.sort((a,b) => direction * (Date.parse(a.registered_at) - Date.parse(b.registered_at)) || a.user_id.localeCompare(b.user_id))
    }
    return NextResponse.json({ items, total, page, pageSize }, {
      headers: { 'Cache-Control': 'private, no-store' },
    })
  } catch {
    return NextResponse.json({ error: 'User intelligence unavailable. Try again.' }, { status: 503 })
  }
}
