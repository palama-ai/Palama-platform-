import { NextResponse } from 'next/server'
import { resolveGatewayCaller, forwardToGateway } from '@/lib/gateway'
import { isRetiredAgnesModel } from '@/lib/retired-models'

/**
 * POST /api/v1/chat/completions — OpenAI-compatible chat via Palama.
 * Auth: Supabase session, sk-palama-... key, or engine (INTERNAL + owner).
 * Only these identities work; the upstream gateway key never leaves the server.
 */

// Code generations take minutes — allow long execution (Vercel: needs Pro+).
export const maxDuration = 300;
export async function POST(request: Request) {
  const caller = await resolveGatewayCaller(request)
  if (!caller) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  let body = ''
  try {
    const payload = await request.json()
    if (isRetiredAgnesModel(payload?.model)) {
      return NextResponse.json({ error: { code: 'model_not_available', message: 'This model has been retired.' } }, { status: 400 })
    }
    body = JSON.stringify(payload)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }
  return forwardToGateway('/chat/completions', { method: 'POST', body, caller })
}
