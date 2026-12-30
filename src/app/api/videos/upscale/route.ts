import { resolveGatewayCaller, resolveOwnerId, forwardToGateway } from '@/lib/gateway'
import { assertApprovedAccess } from '@/lib/waitlist'
import { jsonBodyError, MODEL_REQUEST_LIMIT, readBoundedBody, withBufferedRequestSlot } from '@/lib/bounded-body'
import { prepareUpscale } from '@/lib/video-upscale'

export const maxDuration = 240

async function handle(request: Request) {
  const caller = await resolveGatewayCaller(request)
  const owner = caller && resolveOwnerId(caller)
  if (!caller || !owner) return Response.json({ error: 'Login required' }, { status: 401 })
  const access = await assertApprovedAccess(owner)
  if (!access.allowed) return Response.json({ error: access.message }, { status: access.httpStatus })
  if (request.method === 'GET') {
    const query = new URL(request.url).searchParams
    const id = query.get('video_id')
    if (!id || !/^[a-zA-Z0-9_-]{1,160}$/.test(id)) return Response.json({ error: 'Invalid video ID' }, { status: 400 })
    const suffix = query.get('download') === '1' ? '&download=1' : ''
    return withBufferedRequestSlot(() =>
      forwardToGateway('/videos/upscale?video_id=' + id + suffix, {
        method: 'GET', caller,
        taskId: request.headers.get('x-palama-task-id'),
        sessionId: request.headers.get('x-palama-session-id'),
      }))
  }
  return withBufferedRequestSlot(async () => {
    let raw
    try {
      raw = JSON.parse(await readBoundedBody(request, MODEL_REQUEST_LIMIT))
    } catch (error) {
      return jsonBodyError(error)
    }
    let prepared
    try {
      prepared = prepareUpscale(raw)
    } catch {
      return Response.json({ error: 'Use one non-fragmented MP4 up to 3 MB and a factor from 1.5 to 3.' }, { status: 400 })
    }
    return forwardToGateway('/videos/upscale', {
      method: 'POST', caller, body: prepared.body, mediaReservationUSD: prepared.cost,
      taskId: request.headers.get('x-palama-task-id'),
      sessionId: request.headers.get('x-palama-session-id'),
    })
  })
}

export { handle as POST, handle as GET }
