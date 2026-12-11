import { NextResponse } from 'next/server'
import { resolveGatewayCaller, resolveOwnerId, forwardToGateway } from '@/lib/gateway'
import { assertApprovedAccess } from '@/lib/waitlist'
import { isRetiredAgnesModel } from '@/lib/retired-models'

/**
 * POST /api/images/generations — image generation via Palama.
 *
 * Auth: Supabase session, sk-palama-... key, or engine (INTERNAL + owner).
 */
export const dynamic = 'force-dynamic'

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

  return forwardToGateway('/images/generations', { method: 'POST', body, caller })
}
