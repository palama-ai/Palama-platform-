import { NextResponse } from 'next/server'
import { resolveGatewayCaller, forwardToGateway, type GatewayCaller } from '@/lib/gateway'
import { withoutRetiredModels } from '@/lib/retired-models'
import { withBufferedRequestSlot } from '@/lib/bounded-body'

/** GET /api/v1/models — OpenAI-shaped model catalog via Palama. */
export async function GET(request: Request) {
  const caller = await resolveGatewayCaller(request)
  if (!caller) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  return withBufferedRequestSlot(() => handleModels(caller))
}

async function handleModels(caller: NonNullable<GatewayCaller>) {
  const response = await forwardToGateway('/models', { method: 'GET', caller })
  if (!response.ok) return response
  const catalog = await response.json()
  if (Array.isArray(catalog)) return NextResponse.json(withoutRetiredModels(catalog))
  if (Array.isArray(catalog.data)) catalog.data = withoutRetiredModels(catalog.data)
  if (Array.isArray(catalog.models)) catalog.models = withoutRetiredModels(catalog.models)
  return NextResponse.json(catalog, { status: response.status })
}
