import { NextResponse } from 'next/server'
import { resolveGatewayCaller, resolveOwnerId } from '@/lib/gateway'
import { getAdminClient } from '@/lib/token-usage'

const DAY = 86400000
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10)
const reply = (value: unknown, status = 200) => NextResponse.json(value, {
  status, headers: { 'Cache-Control': 'private, no-store', Vary: 'Authorization, Cookie' },
})

export async function GET(request: Request) {
  const caller = await resolveGatewayCaller(request)
  const userId = caller && resolveOwnerId(caller)
  if (!userId) return reply({ error: 'Login required' }, 401)
  const db = await getAdminClient()
  if (!db) return reply({ error: 'Analytics unavailable' }, 503)
  const now = Date.now()
  const start = Math.floor(now / DAY) * DAY - 29 * DAY
  const days = Array.from({ length: 30 }, (_, index) => ({
    day: isoDay(start + index * DAY), tokens: 0, calls: 0, completed: 0, longestMs: 0,
  }))
  // Stable primary keys and an upper time bound keep pages disjoint during new requests.
  async function read(tasks: boolean) {
    let cursor: string | undefined
    const key = tasks ? 'task_id' : 'request_id'
    for (let page = 0; page < 100; page++) {
      let query = db.from(tasks ? 'product_analytics_tasks' : 'product_model_usage')
        .select(tasks ? 'task_id,created_at,duration_ms' : 'request_id,created_at,input_tokens,output_tokens')
        .eq('user_id', userId).eq('product_key', 'palama-cowork')
        .eq('status', tasks ? 'complete' : 'success')
        .gte('created_at', new Date(start).toISOString()).lte('created_at', new Date(now).toISOString())
        .order(key, { ascending: true }).limit(1000)
      if (cursor) query = query.gt(key, cursor)
      const { data, error } = await query
      if (error || !Array.isArray(data)) throw Error('Analytics unavailable')
      if (!data.length) return
      for (const row of data) {
        const bucket = days[Math.floor((Date.parse(row.created_at) - start) / DAY)]
        if (!bucket) throw Error('Invalid date')
        if (tasks) {
          bucket.completed++
          bucket.longestMs = Math.max(bucket.longestMs, Number(row.duration_ms ?? 0))
        } else {
          bucket.tokens += Number(row.input_tokens) + Number(row.output_tokens)
          bucket.calls++
        }
      }
      cursor = data[data.length - 1][key]
      if (!cursor) throw Error('Invalid cursor')
    }
    throw Error('Incomplete activity window')
  }
  const [models, tasks] = await Promise.allSettled([read(false), read(true)])
  if (models.status === 'rejected' && tasks.status === 'rejected')
    return reply({ error: 'Analytics unavailable' }, 503)
  function range(n: number) {
    const rows = days.slice(-n)
    let run = 0, longestStreak = 0, currentStreak = 0
    rows.forEach((row, i) => {
      run = row.completed ? run + 1 : 0
      longestStreak = Math.max(run, longestStreak)
      if (i >= n - 2 && run) currentStreak = run
    })
    return {
      days: n, end_day: isoDay(now),
      tokensAvailable: models.status === 'fulfilled',
      total_tokens: models.status === 'fulfilled' ? rows.reduce((sum, d) => sum + d.tokens, 0) : null,
      total_requests: models.status === 'fulfilled' ? rows.reduce((sum, d) => sum + d.calls, 0) : null,
      peak_tokens: models.status === 'fulfilled' ? Math.max(...rows.map(d => d.tokens)) : null,
      per_day: models.status === 'fulfilled' ? rows.map(({ day, tokens }) => ({ day, tokens })) : [],
      sessions: tasks.status === 'fulfilled' ? {
        totalTasks: rows.reduce((sum, d) => sum + d.completed, 0),
        longestMs: Math.max(...rows.map(d => d.longestMs)), currentStreak, longestStreak,
      } : null,
    }
  }
  return reply({ week: range(7), month: range(30), asOf: new Date(now).toISOString() })
}
