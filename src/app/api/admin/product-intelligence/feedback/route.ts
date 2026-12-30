import { NextResponse } from 'next/server'
import { isSafeTaskId, isUuid } from '@/lib/security'
import { auditProductIntelligenceAction, requireProductIntelligenceAdmin, validProduct } from '@/lib/product-intelligence/admin'
import { readBoundedBody } from '@/lib/bounded-body'

export const dynamic = 'force-dynamic'
const FEEDBACK_STATUSES = ['open', 'in_progress', 'resolved', 'closed']
const PRIORITIES = ['low', 'normal', 'high', 'urgent']

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, max) : ''
}

export async function GET(request: Request) {
  const auth = await requireProductIntelligenceAdmin()
  if (!auth.ok) return auth.response
  const url = new URL(request.url)
  const page = Math.max(0, Number.parseInt(url.searchParams.get('page') || '0', 10) || 0)
  const product = validProduct(url.searchParams.get('product')) || 'palama-cowork'
  const status = url.searchParams.get('status') || ''
  let query = auth.db.from('product_feedback')
    .select('id,product_key,user_id,task_id,source,rating,category,message,priority,status,contacted,internal_notes,created_at,updated_at', { count: 'exact' })
    .eq('product_key', product)
  if (FEEDBACK_STATUSES.includes(status)) query = query.eq('status', status)
  const { data, error, count } = await query.order('created_at', { ascending: false }).range(page * 40, page * 40 + 39)
  if (error) return NextResponse.json({ error: 'Feedback unavailable' }, { status: 503 })
  return NextResponse.json({ items: data || [], total: count || 0, page }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(request: Request) {
  const auth = await requireProductIntelligenceAdmin()
  if (!auth.ok) return auth.response
  const body = await readBoundedBody(request, 12 * 1024).then((raw) => JSON.parse(raw)).catch(() => null)
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid feedback payload' }, { status: 400 })
  const source = body.source === 'manual' ? 'manual' : 'in_app'
  const rating = body.rating === null || body.rating === undefined || body.rating === '' ? null : Number(body.rating)
  const taskId = text(body.task_id, 128)
  const userId = text(body.user_id, 36)
  if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) return NextResponse.json({ error: 'Rating must be from 1 to 5' }, { status: 400 })
  if (taskId && !isSafeTaskId(taskId)) return NextResponse.json({ error: 'Invalid task identifier' }, { status: 400 })
  if (userId && !isUuid(userId)) return NextResponse.json({ error: 'Invalid user identifier' }, { status: 400 })
  const message = text(body.message, 4000)
  if (!message) return NextResponse.json({ error: 'Feedback message is required' }, { status: 400 })
  const product = validProduct(body.product_key) || 'palama-cowork'
  const row = {
    product_key: product,
    user_id: userId || null,
    task_id: taskId || null,
    source,
    rating,
    category: text(body.category, 80) || 'general',
    message,
    priority: PRIORITIES.includes(body.priority) ? body.priority : 'normal',
    status: 'open',
  }
  const { data, error } = await auth.db.from('product_feedback').insert(row).select('id,created_at').single()
  if (error) return NextResponse.json({ error: 'Feedback could not be saved' }, { status: 503 })
  await auditProductIntelligenceAction(auth.db, auth.userId, 'feedback.create', data.id, { source, category: row.category, priority: row.priority })
  return NextResponse.json({ id: data.id, created_at: data.created_at }, { status: 201 })
}

export async function PATCH(request: Request) {
  const auth = await requireProductIntelligenceAdmin()
  if (!auth.ok) return auth.response
  const body = await readBoundedBody(request, 8 * 1024).then((raw) => JSON.parse(raw)).catch(() => null)
  if (!body || !isUuid(body.id)) return NextResponse.json({ error: 'Invalid feedback identifier' }, { status: 400 })
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (FEEDBACK_STATUSES.includes(body.status)) update.status = body.status
  if (PRIORITIES.includes(body.priority)) update.priority = body.priority
  if (typeof body.contacted === 'boolean') update.contacted = body.contacted
  if (typeof body.internal_notes === 'string') update.internal_notes = text(body.internal_notes, 4000)
  const { error } = await auth.db.from('product_feedback').update(update).eq('id', body.id)
  if (error) return NextResponse.json({ error: 'Feedback could not be updated' }, { status: 503 })
  await auditProductIntelligenceAction(auth.db, auth.userId, 'feedback.update', body.id, {
    status: String(update.status || ''), priority: String(update.priority || ''), contacted: Boolean(update.contacted),
  })
  return NextResponse.json({ ok: true })
}
