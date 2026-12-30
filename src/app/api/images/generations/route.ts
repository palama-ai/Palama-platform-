import { NextResponse } from 'next/server'
import { resolveGatewayCaller, resolveOwnerId, forwardToGateway, type GatewayCaller } from '@/lib/gateway'
import { assertApprovedAccess } from '@/lib/waitlist'
import { isRetiredAgnesModel } from '@/lib/retired-models'
import { jsonBodyError, MODEL_REQUEST_LIMIT, readBoundedBody, withBufferedRequestSlot } from '@/lib/bounded-body'

/**
 * POST /api/images/generations — image generation via Palama.
 *
 * Auth: Supabase session, sk-palama-... key, or engine (INTERNAL + owner).
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 240

export async function POST(request: Request) {
  const caller = await resolveGatewayCaller(request)
  const userId = caller ? resolveOwnerId(caller) : null
  if (!caller || !userId) {
    return NextResponse.json({ error: 'Login required' }, { status: 401 })
  }
  const access = await assertApprovedAccess(userId)
  if (!access.allowed) {
    return NextResponse.json({ error: access.message, code: access.code }, { status: access.httpStatus })
  }
  return withBufferedRequestSlot(() => handleImage(request, caller))
}

async function handleImage(request: Request, caller: NonNullable<GatewayCaller>) {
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

  return forwardToGateway('/images/generations', {
    method: 'POST', body, caller,
    taskId: request.headers.get('x-palama-task-id'),
    sessionId: request.headers.get('x-palama-session-id'),
  })
}
