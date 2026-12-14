import { resolveGatewayCaller, resolveOwnerId } from '@/lib/gateway'
import { readBoundedBody } from '@/lib/bounded-body'
import { checkRateLimit } from '@/lib/security'
import { getAdminClient } from '@/lib/token-usage'

export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return new Response(null,{status:415})
  const caller = await resolveGatewayCaller(request)
  const owner = caller && resolveOwnerId(caller)
  if (!owner) return new Response(null,{status:401})
  if (!(await checkRateLimit('report:'+owner,5,60000)).allowed) return new Response(null,{status:429})
  const body = await readBoundedBody(request,12000).then(JSON.parse).catch(()=>null)
  const details = typeof body?.details === 'string' ? body.details.trim() : ''
  if (!['abuse','sexual','impersonation','copyright','appeal','other'].includes(body?.reason) ||
      !details || details.length > 2000) return new Response(null,{status:400})
  const db = await getAdminClient()
  if (!db) return new Response(null,{status:503})
  const {error} = await db.from('safety_events').insert({kind:'report',user_id:owner,reason:body.reason,details})
  return new Response(null,{status:error ? 503 : 201})
}
