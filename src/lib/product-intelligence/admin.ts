import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { isAdminUser } from '@/lib/security'
import { getAdminClient } from '@/lib/token-usage'

export type ProductIntelligenceAdmin = {
  ok: true
  userId: string
  db: NonNullable<Awaited<ReturnType<typeof getAdminClient>>>
}

export type ProductIntelligenceDenied = {
  ok: false
  response: NextResponse
}

export async function requireProductIntelligenceAdmin(): Promise<ProductIntelligenceAdmin | ProductIntelligenceDenied> {
  try {
    const supabase = await createClient()
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
    if (!isAdminUser(user)) return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
    const db = await getAdminClient()
    if (!db) return { ok: false, response: NextResponse.json({ error: 'Analytics storage unavailable' }, { status: 503 }) }
    return { ok: true, userId: user.id, db }
  } catch (error) {
    console.error('Product Intelligence admin authentication failed:', error)
    return { ok: false, response: NextResponse.json({ error: 'Admin authentication unavailable' }, { status: 503 }) }
  }
}

export function parseAnalyticsWindow(url: URL) {
  const now = Date.now()
  const toRaw = url.searchParams.get('to')
  const fromRaw = url.searchParams.get('from')
  const days = Math.min(365, Math.max(1, Number.parseInt(url.searchParams.get('days') || '30', 10) || 30))
  const toMs = toRaw ? Date.parse(toRaw) : now
  const fromMs = fromRaw ? Date.parse(fromRaw) : toMs - days * 86_400_000
  if (!Number.isFinite(toMs) || !Number.isFinite(fromMs) || fromMs >= toMs || toMs > now + 60_000 || toMs - fromMs > 366 * 86_400_000) {
    return null
  }
  return { from: new Date(fromMs).toISOString(), to: new Date(toMs).toISOString() }
}

export function validProduct(value: string | null): string | null {
  return value === 'palama-cowork' || value === 'palama-browser' ? value : null
}

export function csvEscape(value: unknown): string {
  const text = value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value)
  return `"${text.replace(/"/g, '""')}"`
}

export async function auditProductIntelligenceAction(
  db: NonNullable<Awaited<ReturnType<typeof getAdminClient>>>,
  actorId: string,
  action: string,
  resource: string,
  details: Record<string, string | number | boolean | null> = {}
): Promise<boolean> {
  try {
    const { error } = await db.from('product_analytics_admin_audit').insert({
      actor_id: actorId,
      action: action.slice(0, 80),
      resource: resource.slice(0, 160),
      details,
    })
    if (error) console.error('Product Intelligence audit write failed:', error.message)
    return !error
  } catch (error) {
    console.error('Product Intelligence audit write failed:', error)
    return false
  }
}
