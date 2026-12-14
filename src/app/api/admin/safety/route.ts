import { createClient } from '@/utils/supabase/server'
import { isAdminUser, isUuid } from '@/lib/security'
import { readBoundedBody } from '@/lib/bounded-body'
import { getAdminClient } from '@/lib/token-usage'

export const dynamic = 'force-dynamic'
async function staff() {
  const client = await createClient()
  const {data:{user}} = await client.auth.getUser()
  return user?.email_confirmed_at && isAdminUser(user) ? user.id : null
}
export async function GET(request:Request) {
  if (!await staff()) return new Response(null,{status:403})
  const db = await getAdminClient()
  if (!db) return new Response(null,{status:503})
  const params = new URL(request.url).searchParams
  const page = Math.min(10000,Math.max(0,parseInt(params.get('page')||'0',10)||0))
  let query = db.from('safety_events').select('id,user_id,kind,reason,details,created_at,decision')
  if (params.get('view') === 'holds') query = query.eq('decision','suspend')
  else if (params.get('view') !== 'all') query = query.is('decision',null)
  const user = params.get('user')
  if (isUuid(user)) query = query.eq('user_id',user)
  const {data,error} = await query.order('created_at',{ascending:false}).order('id').range(page*40,page*40+39)
  if (error) return new Response(null,{status:503})
  return Response.json(data,{headers:{'Cache-Control':'private, no-store'}})
}
export async function POST(request:Request) {
  const actor = await staff()
  if (!actor || request.headers.get('x-palama-review') !== '1') return new Response(null,{status:403})
  const body = await readBoundedBody(request,1024).then(JSON.parse).catch(()=>null)
  if (!isUuid(body?.id) || !['suspend','restore','dismiss'].includes(body.action)) return new Response(null,{status:400})
  const db = await getAdminClient()
  if (!db) return new Response(null,{status:503})
  const {data,error} = await db.rpc('review_safety_event',{p_id:body.id,p_actor:actor,p_action:body.action})
  return new Response(null,{status:error ? 503 : data ? 200 : 409})
}
