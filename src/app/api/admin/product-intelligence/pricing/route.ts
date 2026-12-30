import { NextResponse } from 'next/server'
import { auditProductIntelligenceAction, requireProductIntelligenceAdmin } from '@/lib/product-intelligence/admin'
import { readBoundedBody } from '@/lib/bounded-body'

export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireProductIntelligenceAdmin()
  if (!auth.ok) return auth.response
  const { data, error } = await auth.db.from('product_model_pricing')
    .select('id,provider,model,input_usd_per_million,output_usd_per_million,cached_input_usd_per_million,effective_from,effective_to,source,created_at')
    .order('effective_from', { ascending: false }).limit(500)
  if (error) return NextResponse.json({ error: 'Model pricing registry unavailable' }, { status: 503 })
  return NextResponse.json({ prices: data || [] }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(request: Request) {
  const auth = await requireProductIntelligenceAdmin()
  if (!auth.ok) return auth.response
  const body = await readBoundedBody(request, 8 * 1024).then((raw) => JSON.parse(raw)).catch(() => null) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Invalid model price' }, { status: 400 })
  const provider = typeof body.provider === 'string' ? body.provider.trim().slice(0, 80) : ''
  const model = typeof body.model === 'string' ? body.model.trim().slice(0, 160) : ''
  const input = Number(body.input_usd_per_million)
  const output = Number(body.output_usd_per_million)
  const cached = body.cached_input_usd_per_million === '' || body.cached_input_usd_per_million === undefined || body.cached_input_usd_per_million === null
    ? null : Number(body.cached_input_usd_per_million)
  const effectiveFrom = typeof body.effective_from === 'string' ? new Date(body.effective_from) : new Date()
  const effectiveTo = body.effective_to ? new Date(String(body.effective_to)) : null
  if (!provider || !model || !Number.isFinite(input) || input < 0 || !Number.isFinite(output) || output < 0
    || (cached !== null && (!Number.isFinite(cached) || cached < 0))
    || !Number.isFinite(effectiveFrom.getTime()) || (effectiveTo && (!Number.isFinite(effectiveTo.getTime()) || effectiveTo <= effectiveFrom))) {
    return NextResponse.json({ error: 'Check provider, model, non-negative rates, and effective dates.' }, { status: 400 })
  }
  const { data, error } = await auth.db.from('product_model_pricing').upsert({
    provider, model, input_usd_per_million: input, output_usd_per_million: output,
    cached_input_usd_per_million: cached, effective_from: effectiveFrom.toISOString(),
    effective_to: effectiveTo?.toISOString() || null, source: 'admin',
  }, { onConflict: 'provider,model,effective_from' }).select('id').single()
  if (error) return NextResponse.json({ error: 'Model price could not be saved' }, { status: 503 })
  await auditProductIntelligenceAction(auth.db, auth.userId, 'model_pricing.create', `${provider}/${model}`, {
    input_usd_per_million: input, output_usd_per_million: output, effective_from: effectiveFrom.toISOString(),
  })
  return NextResponse.json({ id: data.id }, { status: 201 })
}
