import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { getAdminClient, getQuota, quotaPeriodUTC } from '@/lib/token-usage'

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const quota = await getQuota(user.id)
    const { week_start, resets_at } = quotaPeriodUTC()

    const now = new Date()
    const resetDate = new Date(resets_at)
    const msUntilReset = Math.max(0, resetDate.getTime() - now.getTime())
    const daysUntilReset = Math.floor(msUntilReset / (1000 * 60 * 60 * 24))
    const hoursUntilReset = Math.floor((msUntilReset % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
    const minsUntilReset = Math.floor((msUntilReset % (1000 * 60 * 60)) / (1000 * 60))

    // Query real weekly token_usage logs for this user (no synthetic fabrication)
    let usageRows: Array<{ model?: string | null; total_tokens?: number | null; created_at?: string | null }> = []
    try {
      const admin = await getAdminClient()
      const db = admin || supabase
      const { data: rows } = await db
        .from('token_usage')
        .select('model, total_tokens, created_at')
        .eq('user_id', user.id)
        .gte('created_at', week_start)
        .order('created_at', { ascending: true })
        .limit(2000)
      if (Array.isArray(rows)) usageRows = rows
    } catch {}

    const used = Number(quota.used_tokens || 0)

    // Real 24-hour UTC distribution from actual usage rows
    const hourBuckets = new Array<number>(24).fill(0)
    const weekStartMs = new Date(week_start).getTime()
    const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    const dailyBuckets = new Array<number>(7).fill(0)
    const dailyRequests = new Array<number>(7).fill(0)
    const modelMap = new Map<string, { tokens: number; calls: number }>()

    for (const row of usageRows) {
      const tokens = Math.max(0, Number(row.total_tokens) || 0)
      if (row.created_at) {
        const dt = new Date(row.created_at)
        if (!Number.isNaN(dt.getTime())) {
          hourBuckets[dt.getUTCHours()] += tokens
          const dayIdx = Math.floor((dt.getTime() - weekStartMs) / (24 * 3600 * 1000))
          if (dayIdx >= 0 && dayIdx < 7) {
            dailyBuckets[dayIdx] += tokens
            dailyRequests[dayIdx] += 1
          }
        }
      }
      const modelName = (row.model || '').trim() || 'Palama Default'
      const cur = modelMap.get(modelName) || { tokens: 0, calls: 0 }
      cur.tokens += tokens
      cur.calls += 1
      modelMap.set(modelName, cur)
    }

    const totalLoggedTokens = usageRows.reduce((acc, r) => acc + Math.max(0, Number(r.total_tokens) || 0), 0)
    const denom = totalLoggedTokens > 0 ? totalLoggedTokens : 1

    const hourlyDistribution = hourBuckets.map((tokens, hourIdx) => ({
      hour: `${String(hourIdx).padStart(2, '0')}:00`,
      tokens,
      pct: totalLoggedTokens > 0 ? Number(((tokens / denom) * 100).toFixed(1)) : 0,
    }))

    const dailyDistribution = dayLabels.map((day, idx) => ({
      day,
      tokens: dailyBuckets[idx],
      calls: dailyRequests[idx],
    }))

    const modelBreakdown = Array.from(modelMap.entries())
      .map(([name, info]) => ({
        name,
        tokens: info.tokens,
        calls: info.calls,
        pct: totalLoggedTokens > 0 ? Math.round((info.tokens / denom) * 100) : 0,
      }))
      .sort((a, b) => b.tokens - a.tokens)
      .slice(0, 6)

    return NextResponse.json({
      quota: {
        ...quota,
        used_tokens: used,
        remaining_tokens: quota.remaining_tokens ?? Math.max(0, (quota.total_quota || 0) - used),
      },
      totalCalls: usageRows.length,
      reset: {
        week_start,
        resets_at,
        days: daysUntilReset,
        hours: hoursUntilReset,
        minutes: minsUntilReset,
        formatted: `${daysUntilReset}d ${hoursUntilReset}h ${minsUntilReset}m`,
      },
      dailyDistribution,
      hourlyDistribution,
      modelBreakdown,
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 })
  }
}
