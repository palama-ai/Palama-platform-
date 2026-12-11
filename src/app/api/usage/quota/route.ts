import { NextResponse } from 'next/server'
import { resolveGatewayCaller, resolveOwnerId } from '@/lib/gateway'
import { getBudgetStatus } from '@/lib/budget'

/**
 * GET /api/usage/quota — weekly USD cost budget for the caller.
 * Auth: Supabase session, sk-palama-... key, or engine with sb:<uid> owner.
 *
 * Contract: quota_type "cost" (weekly_budget_usd = 0.5), used/reserved/remaining
 * in USD, percentages from (used + reserved) / budget, and token fields kept as
 * telemetry-only backward-compat fields (total_quota: 0, remaining_tokens: null).
 * Unverifiable state fails closed: unknown=true and is_exceeded=true.
 */
export async function GET(request: Request) {
  const caller = await resolveGatewayCaller(request)
  const userId = caller ? resolveOwnerId(caller) : null
  if (!userId) {
    return NextResponse.json({ error: 'Login required' }, { status: 401 })
  }
  const quota = await getBudgetStatus(userId)
  return NextResponse.json(quota, { headers: { 'Cache-Control': 'no-store' } })
}
