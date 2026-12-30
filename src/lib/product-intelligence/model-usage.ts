import { getAdminClient } from '@/lib/token-usage'
import type { ModelPrice } from '@/lib/budget'

export type ModelUsageRecord = {
  requestId: string
  productKey: string
  userId: string
  taskId: string | null
  sessionId: string | null
  provider: string
  model: string
  inputTokens: number
  outputTokens: number
  cachedTokens?: number
  reasoningTokens?: number
  latencyMs: number | null
  status: 'success' | 'error'
  costUSD: number
  costBasis: 'provider_reported' | 'pricing_registry' | 'openrouter_catalog' | 'environment_override' | 'fallback_estimate' | 'fixed_estimate' | 'none'
}

export async function getRegistryModelPrice(model: string): Promise<{ price: ModelPrice; provider: string } | null> {
  if (!model) return null
  try {
    const db = await getAdminClient()
    if (!db) return null
    const now = new Date().toISOString()
    const { data, error } = await db.from('product_model_pricing')
      .select('provider,input_usd_per_million,output_usd_per_million,cached_input_usd_per_million,effective_from,effective_to')
      .eq('model', model).lte('effective_from', now).order('effective_from', { ascending: false }).limit(20)
    if (error || !Array.isArray(data)) return null
    const activeRows = data.filter((item: { effective_to: string | null }) => !item.effective_to || Date.parse(item.effective_to) > Date.now())
    const providerPrefix = model.includes('/') ? model.split('/')[0].toLowerCase() : ''
    const row = (providerPrefix && activeRows.find((item: { provider: string }) => String(item.provider).toLowerCase() === providerPrefix)) || activeRows[0]
    if (!row) return null
    const prompt = Number(row.input_usd_per_million) / 1_000_000
    const completion = Number(row.output_usd_per_million) / 1_000_000
    if (!Number.isFinite(prompt) || !Number.isFinite(completion) || prompt < 0 || completion < 0) return null
    const cached = row.cached_input_usd_per_million === null || row.cached_input_usd_per_million === undefined
      ? undefined : Number(row.cached_input_usd_per_million) / 1_000_000
    return { price: { prompt, completion, ...(cached !== undefined && Number.isFinite(cached) && cached >= 0 ? { cachedPrompt: cached } : {}) }, provider: String(row.provider || 'unknown').slice(0, 80) }
  } catch {
    return null
  }
}

export async function recordProductModelUsage(row: ModelUsageRecord): Promise<void> {
  if (!row.requestId || !row.userId) return
  try {
    const db = await getAdminClient()
    if (!db) return
    const { error } = await db.from('product_model_usage').upsert({
      request_id: row.requestId,
      product_key: row.productKey,
      user_id: row.userId,
      task_id: row.taskId,
      session_id: row.sessionId,
      provider: row.provider.slice(0, 80),
      model: row.model.slice(0, 160),
      input_tokens: Math.max(0, Math.floor(row.inputTokens || 0)),
      output_tokens: Math.max(0, Math.floor(row.outputTokens || 0)),
      cached_tokens: Math.max(0, Math.floor(row.cachedTokens || 0)),
      reasoning_tokens: Math.max(0, Math.floor(row.reasoningTokens || 0)),
      latency_ms: row.latencyMs === null ? null : Math.max(0, Math.floor(row.latencyMs)),
      status: row.status,
      cost_usd: Math.max(0, Number(row.costUSD) || 0),
      cost_basis: row.costBasis,
    }, { onConflict: 'request_id' })
    if (error) console.error('Product model usage write failed:', error.message)
  } catch (error) {
    console.error('Product model usage write failed:', error)
  }
}
