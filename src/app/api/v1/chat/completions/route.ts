import { NextResponse } from 'next/server'
import { resolveGatewayCaller, forwardToGateway, type GatewayCaller } from '@/lib/gateway'
import { isRetiredAgnesModel } from '@/lib/retired-models'
import { jsonBodyError, MODEL_REQUEST_LIMIT, readBoundedBody, withBufferedRequestSlot } from '@/lib/bounded-body'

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
  return withBufferedRequestSlot(() => handleChat(request, caller))
}

async function handleChat(request: Request, caller: NonNullable<GatewayCaller>) {
  let body = ''
  try {
    body = await readBoundedBody(request, MODEL_REQUEST_LIMIT)
    const payload = JSON.parse(body)
    if (isRetiredAgnesModel(payload?.model)) {
      return NextResponse.json({ error: { code: 'model_not_available', message: 'This model has been retired.' } }, { status: 400 })
    }
  } catch (error) {
    return jsonBodyError(error)
  }
  return forwardToGateway('/chat/completions', {
    method: 'POST', body, caller,
    taskId: request.headers.get('x-palama-task-id'),
    sessionId: request.headers.get('x-palama-session-id'),
  })
}
