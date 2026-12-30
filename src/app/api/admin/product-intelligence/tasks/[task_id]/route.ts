import { NextResponse } from 'next/server'
import { isSafeTaskId } from '@/lib/security'
import { requireProductIntelligenceAdmin, validProduct } from '@/lib/product-intelligence/admin'

export const dynamic = 'force-dynamic'

export async function GET(request: Request, context: { params: Promise<{ task_id: string }> }) {
  const auth = await requireProductIntelligenceAdmin()
  if (!auth.ok) return auth.response
  const { task_id: taskId } = await context.params
  if (!isSafeTaskId(taskId)) return NextResponse.json({ error: 'Invalid task identifier' }, { status: 400 })
  const product = validProduct(new URL(request.url).searchParams.get('product')) || 'palama-cowork'
  const { data: task, error } = await auth.db.from('product_analytics_tasks')
    .select('product_key,task_id,user_id,session_id,agent_version,model,execution_mode,status,created_at,started_at,completed_at,duration_ms,steps_executed,tool_calls,retry_count,human_intervention,error_code,error_category')
    .eq('product_key', product).eq('task_id', taskId).maybeSingle()
  if (error) return NextResponse.json({ error: 'Task detail unavailable' }, { status: 503 })
  if (!task) return NextResponse.json({ error: 'Task not found' }, { status: 404 })

  const [events, usage, feedback] = await Promise.all([
    auth.db.from('product_analytics_events')
      .select('event_id,event_name,stage_name,stage_started_at,stage_ended_at,duration_ms,status,retry_count,error_code,error_category,model,tool_name,properties,created_at')
      .eq('product_key', product).eq('task_id', taskId).order('created_at', { ascending: true }).limit(1000),
    auth.db.from('product_model_usage')
      .select('request_id,provider,model,input_tokens,output_tokens,cached_tokens,reasoning_tokens,latency_ms,status,cost_usd,cost_basis,created_at')
      .eq('product_key', product).eq('task_id', taskId).order('created_at', { ascending: true }).limit(500),
    auth.db.from('product_feedback')
      .select('id,rating,category,message,priority,status,source,contacted,created_at')
      .eq('product_key', product).eq('task_id', taskId).order('created_at', { ascending: false }).limit(100),
  ])
  if (events.error || usage.error || feedback.error) {
    return NextResponse.json({ error: 'Task detail records unavailable' }, { status: 503 })
  }
  return NextResponse.json({ task, events: events.data || [], modelUsage: usage.data || [], feedback: feedback.data || [] }, {
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
