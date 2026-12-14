import { getAdminClient } from './token-usage'
import { classify, inputContent, outputContent } from './content-safety'

function denied(code:string, message:string, status=403) {
  return Response.json({ error: { code, message } }, {status,headers:{'Cache-Control':'no-store'}})
}

export async function safetyCheck(owner:string, path:string, body:unknown, output?:string) {
  const mode = process.env.PALAMA_SAFETY_MODE?.trim()
  if (!mode || mode === 'off') return null
  const unavailable = () => denied('safety_unavailable','Could not check this request. Please try again later.',503)
  try {
    if (mode !== 'enforce' || (process.env.PALAMA_SAFETY_SERVICE_KEY?.trim().length || 0) < 32) return unavailable()
    const db = await getAdminClient()
    if (!db) return unavailable()
    const {data,error} = await db.from('safety_holds').select('user_id').eq('user_id',owner).maybeSingle()
    if (error) return unavailable()
    if (data) return denied('account_suspended','AI access is suspended. Contact office@palamalab.com to request a review.')
    if (path === '/models') return null
    if (path !== '/chat/completions' && path !== '/images/generations') {
      return denied('unsupported_media','This media type is unavailable while safety checks are enabled.')
    }
    const image = path === '/images/generations'
    const content = output === undefined ? inputContent(body,image) : outputContent(output,image)
    const reason = await classify(content,process.env.OPENAI_MODERATION_API_KEY?.trim() || '',output === undefined)
    if (!reason) return null
    const {error:logError} = await db.from('safety_events').insert({
      user_id:owner,kind:output === undefined ? 'input':'output',reason:reason.slice(0,120),
    })
    if (logError) return unavailable()
    return denied('content_blocked','Content blocked by safety checks. If this is a mistake, request a review at www.palamalab.com/report.')
  } catch { return unavailable() }
}
