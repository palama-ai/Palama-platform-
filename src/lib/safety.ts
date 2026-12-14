import { getAdminClient } from './token-usage'
import { classify, inputContent, localPolicy, outputContent } from './content-safety'

let degradedNotice = false
let modeNotice = false

function denied(code:string, message:string, status=403) {
  return Response.json({ error: { code, message } }, {status,headers:{'Cache-Control':'no-store'}})
}

// All failures keep the 503 status (fail closed), but the machine-readable
// code names the exact branch so deployment problems are diagnosable from
// logs without exposing any secret or content.
function unavailable(code:string, detail?:string) {
  const note = detail ? String(detail).slice(0,200) : ''
  if (note) console.warn(`[safety] ${code}: ${note}`)
  // The note names which half failed (input/output) and what the provider
  // said. It is the same string already written to the server log, carries no
  // prompt content and no secret, so the client may echo it for support.
  return Response.json(
    { error: { code, message: 'Could not check this request. Please try again later.', ...(note ? { detail: note } : {}) } },
    { status: 503, headers: { 'Cache-Control': 'no-store' } })
}

export async function safetyCheck(owner:string, path:string, body:unknown, output?:string) {
  const mode = process.env.PALAMA_SAFETY_MODE?.trim()
  if (!mode || mode === 'off') return null
  // 'degraded' is the operator's valve for a moderation outage: every local
  // check still runs (account hold, media allowlist, policy patterns) and only
  // the provider call is skipped. Model output is not pattern-checked here,
  // because those patterns match ordinary prose far too often.
  const degraded = mode === 'degraded'
  // One line per process, so a log paste proves which env value the deployment
  // actually loaded instead of forcing a guess.
  if (!modeNotice) {
    modeNotice = true
    const keyChars = (process.env.PALAMA_SAFETY_SERVICE_KEY ?? '').length
    const moderatorChars = (process.env.OPENAI_MODERATION_API_KEY ?? '').length
    console.warn(`[safety] mode=${mode} degraded=${degraded} serviceKeyChars=${keyChars} moderatorKeyChars=${moderatorChars}`)
  }
  try {
    const serviceKeyLen = process.env.PALAMA_SAFETY_SERVICE_KEY?.trim().length || 0
    if ((mode !== 'enforce' && !degraded) || serviceKeyLen < 32) {
      return unavailable('safety_not_configured', `mode=${mode || 'unset'} serviceKeyChars=${serviceKeyLen}`)
    }
    const db = await getAdminClient()
    if (!db) return unavailable('safety_data_unavailable','service-role client unavailable')
    const {data,error} = await db.from('safety_holds').select('user_id').eq('user_id',owner).maybeSingle()
    if (error) return unavailable('safety_data_unavailable', error.message)
    if (data) return denied('account_suspended','AI access is suspended. Contact office@palamalab.com to request a review.')
    if (path === '/models') return null
    if (path !== '/chat/completions' && path !== '/images/generations') {
      return denied('unsupported_media','This media type is unavailable while safety checks are enabled.')
    }
    const image = path === '/images/generations'
    if (degraded) {
      if (!degradedNotice) {
        degradedNotice = true
        console.warn('[safety] degraded: moderation provider skipped, local policy only')
      }
      // Local patterns cannot inspect generated images or uploaded images.
      // Keep those paths fail-closed while allowing only text-only chat input.
      if (image) return unavailable('safety_moderation_unavailable','degraded mode cannot moderate image generation')
      if (output !== undefined) return null
      let content: ReturnType<typeof inputContent>
      try { content = inputContent(body,image) }
      catch (e) { return unavailable('safety_check_failed', e instanceof Error ? e.message : 'Invalid content') }
      if (content.images.length) return unavailable('safety_moderation_unavailable','degraded mode cannot moderate image input')
      const localReason = localPolicy(content, true)
      if (!localReason) return null
      const {error:degradedLogError} = await db.from('safety_events').insert({
        user_id:owner,kind:'input',reason:localReason.slice(0,120),
      })
      if (degradedLogError) return unavailable('safety_log_failed', degradedLogError.message)
      return denied('content_blocked','Content blocked by safety checks. If this is a mistake, request a review at www.palamalab.com/report.')
    }
    const moderatorKey = process.env.OPENAI_MODERATION_API_KEY?.trim() || ''
    if (!moderatorKey) return unavailable('safety_moderation_not_configured','OPENAI_MODERATION_API_KEY missing')
    let reason: string | null
    try {
      const content = output === undefined ? inputContent(body,image) : outputContent(output,image)
      reason = await classify(content, moderatorKey, output === undefined)
    } catch (e) {
      const detail = e instanceof Error ? e.message : ''
      const reason = /^(Moderation HTTP [0-9]{3}(?: \([a-z0-9_]+\))?(?:: .{1,160})?|Moderation unavailable|Incomplete safety results|Cannot verify content|Unsupported content|Invalid image|Inline images required|Unsupported image|Unexpected output)$/.test(detail)
        ? detail : e instanceof Error ? e.name : 'Unknown'
      // An exhausted retry budget means the moderation provider, not the
      // content, failed the check. A permanent rejection (no quota, no
      // billing) is named separately: only an operator can clear it.
      const quota = /^Moderation HTTP [0-9]{3} \((?:insufficient_quota|billing_hard_limit_reached|account_deactivated)\)(?:: .{1,160})?$/.test(detail)
      const throttled = /^Moderation (?:HTTP (?:429|500|502|503|504)|unavailable)/.test(detail)
      return unavailable(
        quota ? 'safety_moderation_quota_exhausted'
          : throttled ? 'safety_moderation_unavailable'
          : 'safety_check_failed',
        (output === undefined ? 'input ' : 'output ') + reason)
    }
    if (!reason) return null
    const {error:logError} = await db.from('safety_events').insert({
      user_id:owner,kind:output === undefined ? 'input':'output',reason:reason.slice(0,120),
    })
    if (logError) return unavailable('safety_log_failed', logError.message)
    return denied('content_blocked','Content blocked by safety checks. If this is a mistake, request a review at www.palamalab.com/report.')
  } catch (e) {
    return unavailable('safety_unavailable', e instanceof Error ? e.message : String(e))
  }
}
