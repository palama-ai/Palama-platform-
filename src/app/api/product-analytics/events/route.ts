import { NextResponse } from 'next/server'
import { resolveGatewayCaller, resolveOwnerId } from '@/lib/gateway'
import { checkRateLimit, isSafeTaskId, isUuid } from '@/lib/security'
import { getAdminClient } from '@/lib/token-usage'
import { readBoundedBody } from '@/lib/bounded-body'

export const dynamic = 'force-dynamic'

const TASK_STATUSES = new Set([
  'pending', 'running', 'waiting', 'complete', 'cancelled', 'error', 'blocked', 'not_verified', 'partial_failure',
])
const STAGES = new Set([
  'understanding', 'planning', 'tool_selection', 'execution', 'browser_interaction', 'recovery', 'verification', 'final_output',
])
const EVENT_NAMES = new Set(['task_started', 'task_terminal', 'stage_completed'])
const PRODUCTS = new Set(['palama-cowork', 'palama-browser'])
const STAGE_STATUSES = new Set(['success', 'failure'])
const ERROR_CODES = new Set(['agent_error', 'verification_failed', 'timeout'])
const ERROR_CATEGORIES = new Set(['execution', 'blocked', 'not_verified', 'timeout'])

function safeText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  const clean = value.trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, max)
  return clean || null
}

function safeTimestamp(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null
  const time = Date.parse(value)
  return Number.isFinite(time) ? new Date(time).toISOString() : null
}

function nonNegativeInt(value: unknown, max = 1_000_000): number {
  const n = Number(value)
  return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0
}

export async function POST(request: Request) {
  const caller = await resolveGatewayCaller(request)
  if (!caller) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = resolveOwnerId(caller)
  if (!userId || !isUuid(userId)) return NextResponse.json({ error: 'Verified user required' }, { status: 401 })
  const rateLimit = await checkRateLimit(`product-analytics:${userId}`, 120, 60_000)
  if (!rateLimit.allowed) return NextResponse.json({ error: 'Too many analytics requests' }, { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSec) } })

  let body: unknown
  try {
    body = JSON.parse(await readBoundedBody(request, 128 * 1024))
  } catch {
    return NextResponse.json({ error: 'Invalid analytics payload' }, { status: 400 })
  }
  const rawEvents = (body as { events?: unknown })?.events
  if (!Array.isArray(rawEvents) || rawEvents.length < 1 || rawEvents.length > 100) {
    return NextResponse.json({ error: 'Expected 1 to 100 events' }, { status: 400 })
  }

  const productKey = safeText((body as { product_key?: unknown }).product_key, 64) || 'palama-cowork'
  if (!PRODUCTS.has(productKey)) return NextResponse.json({ error: 'Unknown product' }, { status: 400 })
  const db = await getAdminClient()
  if (!db) return NextResponse.json({ error: 'Analytics storage unavailable' }, { status: 503 })

  let accepted = 0
  let duplicates = 0
  for (const raw of rawEvents) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return NextResponse.json({ error: 'Invalid event row' }, { status: 400 })
    }
    const event = raw as Record<string, unknown>
    const eventId = safeText(event.event_id, 36)
    const taskId = safeText(event.task_id, 128)
    const eventName = safeText(event.event_name, 64)
    const status = safeText(event.status, 32)
    if (!isUuid(eventId) || !isSafeTaskId(taskId) || !eventName || !EVENT_NAMES.has(eventName) || !status || !TASK_STATUSES.has(status)) {
      return NextResponse.json({ error: 'Invalid event identity or status' }, { status: 400 })
    }
    const stageName = safeText(event.stage_name, 80)
    if (eventName === 'stage_completed' && (!stageName || !STAGES.has(stageName))) {
      return NextResponse.json({ error: 'Invalid stage name' }, { status: 400 })
    }
    const sessionId = safeText(event.session_id, 160)
    if (sessionId && !/^[A-Za-z0-9_-]{1,160}$/.test(sessionId)) {
      return NextResponse.json({ error: 'Invalid session identifier' }, { status: 400 })
    }
    const rawProperties = event.properties && typeof event.properties === 'object' && !Array.isArray(event.properties)
      ? event.properties as Record<string, unknown> : {}
    const properties: Record<string, string | number | boolean> = {}
    const stageStatus = safeText(rawProperties.stage_status, 20)
    if (stageStatus && STAGE_STATUSES.has(stageStatus)) properties.stage_status = stageStatus
    const stageErrorCode = safeText(rawProperties.stage_error_code, 40)
    if (stageErrorCode && ERROR_CODES.has(stageErrorCode)) properties.stage_error_code = stageErrorCode
    const agentName = safeText(rawProperties.agent, 80)
    if (agentName && /^[A-Za-z0-9_-]{1,80}$/.test(agentName)) properties.agent = agentName
    for (const key of ['retry_count', 'stage_retry_count', 'tool_calls', 'steps_executed']) {
      if (rawProperties[key] !== undefined) properties[key] = nonNegativeInt(rawProperties[key])
    }
    if (typeof rawProperties.human_intervention === 'boolean') properties.human_intervention = rawProperties.human_intervention

    const payload = {
      event_id: eventId,
      product_key: productKey,
      task_id: taskId,
      user_id: userId,
      session_id: sessionId,
      event_name: eventName,
      stage_name: stageName,
      stage_started_at: safeTimestamp(event.stage_started_at),
      stage_ended_at: safeTimestamp(event.stage_ended_at),
      created_at: safeTimestamp(event.created_at) || new Date().toISOString(),
      task_created_at: safeTimestamp(event.task_created_at),
      started_at: safeTimestamp(event.started_at),
      completed_at: safeTimestamp(event.completed_at),
      duration_ms: nonNegativeInt(event.duration_ms, 86_400_000),
      status,
      retry_count: nonNegativeInt(event.retry_count),
      steps_executed: nonNegativeInt(event.steps_executed),
      tool_calls: nonNegativeInt(event.tool_calls),
      human_intervention: event.human_intervention === true,
      error_code: ERROR_CODES.has(safeText(event.error_code, 40) || '') ? safeText(event.error_code, 40) : null,
      error_category: ERROR_CATEGORIES.has(safeText(event.error_category, 40) || '') ? safeText(event.error_category, 40) : null,
      model: (() => { const value = safeText(event.model, 160); return value && /^[A-Za-z0-9._:/-]{1,160}$/.test(value) ? value : null })(),
      execution_mode: ['BASIC', 'COMPLEX'].includes(safeText(event.execution_mode, 40) || '') ? safeText(event.execution_mode, 40) : null,
      agent_version: safeText(event.agent_version, 80),
      tool_name: (() => { const value = safeText(event.tool_name, 80); return value && /^[A-Za-z0-9_.:-]{1,80}$/.test(value) ? value : null })(),
      properties,
    }
    const { data, error } = await db.rpc('record_product_analytics_event', { p_event: payload })
    if (error) {
      console.error('Product analytics event write failed:', error.message)
      return NextResponse.json({ error: 'Analytics event write failed' }, { status: 503 })
    }
    if (data === true) accepted += 1
    else duplicates += 1
  }

  return NextResponse.json({ accepted, duplicates }, { headers: { 'Cache-Control': 'no-store' } })
}
