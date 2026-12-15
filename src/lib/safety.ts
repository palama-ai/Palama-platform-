import { getAdminClient } from './token-usage'
import { classify, inputContent, outputContent, moderationRetrySeconds } from './content-safety'

let modeNotice = false

// A legacy degraded deployment must still obtain a real verdict before
// it can attest that a request was checked to the protected gateway.
export function safetyMode() {
  const mode = process.env.PALAMA_SAFETY_MODE?.trim()
  return mode === 'degraded' ? 'enforce' : mode
}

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

export async function safetyCheck(owner:string, path:string, body:unknown, output?:string,
  videoFrames?: () => Promise<string[]>) {
  const mode = safetyMode()
  if (!mode || mode === 'off') return null
  // One line per process, so a log paste proves which env value the deployment
  // actually loaded instead of forcing a guess.
  if (!modeNotice) {
    modeNotice = true
    console.info(`[safety] configured=${process.env.PALAMA_SAFETY_MODE?.trim()} effective=${mode}`)
  }
  try {
    const serviceKeyLen = process.env.PALAMA_SAFETY_SERVICE_KEY?.trim().length || 0
    if (mode !== 'enforce' || serviceKeyLen < 32) {
      return unavailable('safety_not_configured', `mode=${mode || 'unset'} serviceKeyChars=${serviceKeyLen}`)
    }
    const db = await getAdminClient()
    if (!db) return unavailable('safety_data_unavailable','service-role client unavailable')
    const {data,error} = await db.from('safety_holds').select('user_id').eq('user_id',owner).maybeSingle()
    if (error) return unavailable('safety_data_unavailable', error.message)
    if (data) return denied('account_suspended','AI access is suspended. Contact office@palamalab.com to request a review.')
    if (path === '/models') return null
    // Polling carries only an opaque owner-scoped job ID. The gateway
    // sanitizes job metadata and checks the actual MP4 before delivery.
    if (/^\/videos\/upscale\?video_id=[a-zA-Z0-9_-]{1,160}(&download=1)?$/.test(path)
        && body == null && output === undefined) return null
    const video = path === '/videos/upscale' && !!videoFrames
    if (path !== '/chat/completions' && path !== '/images/generations' && !video) {
      return denied('unsupported_media','This media type is unavailable while safety checks are enabled.')
    }
    const image = path === '/images/generations'
    const moderatorKey = process.env.OPENAI_MODERATION_API_KEY?.trim() || ''
    if (!moderatorKey) return unavailable('safety_moderation_not_configured','OPENAI_MODERATION_API_KEY missing')
    let reason: string | null
    try {
      const content = video && videoFrames ? { text: [], images: await videoFrames() }
        : output === undefined ? inputContent(body,image) : outputContent(output,image)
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
      const failure = unavailable(
        quota ? 'safety_moderation_quota_exhausted'
          : throttled ? 'safety_moderation_unavailable'
          : 'safety_check_failed',
        (output === undefined ? 'input ' : 'output ') + reason)
      // Only an input throttle is safe to repeat. The output side may
      // already have incurred an upstream charge.
      if (!quota && output === undefined && /^Moderation HTTP 429\b/.test(detail)) {
        failure.headers.set('Retry-After', String(moderationRetrySeconds()))
      }
      return failure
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
