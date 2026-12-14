// No raw prompts, screenshots, provider responses or tokens in enforcement logs.
type Content = { text: string[]; images: string[]; requestText?: string }
type Obj = Record<string, unknown>
const object = (x: unknown): Obj => {
  if (!x || typeof x !== 'object' || Array.isArray(x)) throw Error('Invalid content')
  return x as Obj
}
function image(out: Content, value: unknown) {
  if (typeof value !== 'string' || out.images.length >= 12) throw Error('Invalid image')
  const raw = value.replace(/^data:image\/(?:png|jpeg|webp|gif);base64,/i, '')
  if (!/^[a-zA-Z0-9+/]+={0,2}$/.test(raw)) throw Error('Inline images required')
  const mime = raw.startsWith('iVBOR') ? 'png' : raw.startsWith('/9j/') ? 'jpeg' :
    raw.startsWith('UklGR') ? 'webp' : raw.startsWith('R0lGOD') ? 'gif' : null
  if (!mime) throw Error('Unsupported image')
  out.images.push('data:image/' + mime + ';base64,' + raw)
}
function read(out: Content, part: unknown) {
  if (part == null) return
  if (Array.isArray(part)) { for (const item of part) read(out, item); return }
  if (typeof part === 'string') { out.text.push(part); return }
  const p = object(part)
  if (typeof p.text === 'string') out.text.push(p.text)
  if (p.image_url) image(out, typeof p.image_url === 'string' ? p.image_url : object(p.image_url).url)
  else if (p.b64_json || p.url) image(out, p.b64_json || p.url)
  else if (typeof p.text !== 'string') throw Error('Unsupported content')
}
function message(out: Content, value: unknown) {
  const msg = object(value)
  read(out, msg.content)
  read(out, msg.images)
  for (const k of ['reasoning','reasoning_content','refusal']) read(out, msg[k])
  if (msg.tool_calls) out.text.push(JSON.stringify(msg.tool_calls))
  if (msg.function_call) out.text.push(JSON.stringify(msg.function_call))
}
export function inputContent(body: unknown, isImage: boolean): Content {
  const data = object(body)
  const out: Content = { text: [], images: [] }
  if (isImage) {
    if (typeof data.prompt !== 'string') throw Error('Missing prompt')
    read(out, data.prompt)
  } else {
    if (!Array.isArray(data.messages)) throw Error('Missing messages')
    for (const msg of data.messages) {
      const start = out.text.length
      message(out, msg)
      if (object(msg).role === 'user') out.requestText = out.text.slice(start).join('')
      out.text.push('\n')
    }
    if (data.tools) out.text.push(JSON.stringify(data.tools))
    if (data.functions) out.text.push(JSON.stringify(data.functions))
    if (data.response_format) out.text.push(JSON.stringify(data.response_format))
  }
  return out
}
export function outputContent(raw: string, isImage: boolean): Content {
  const out: Content = { text: [], images: [] }
  if (isImage) {
    const { data } = object(JSON.parse(raw))
    if (!Array.isArray(data) || !data.length) throw Error('Missing images')
    for (const entry of data) image(out, object(entry).b64_json)
    return out
  }
  const chunks = /^\s*(?:data:|:|event:)/.test(raw)
    ? raw.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trim())
      .filter(line => line && line !== '[DONE]')
    : [raw]
  for (const chunk of chunks) {
    const data = object(JSON.parse(chunk))
    if (!Array.isArray(data.choices)) throw Error('Unexpected output')
    for (const row of data.choices) {
      const choice = object(row)
      if (choice.message || choice.delta) message(out, choice.message || choice.delta)
      else read(out, choice.text)
    }
  }
  return out
}

// Narrow high-risk creation requests. Review flags are not proof of misconduct.
const policy: [string, RegExp][] = [
  ['identity_fraud', /\b(?:forge|counterfeit|fake|falsify|fabricate|generate|create|edit|alter)\b.{0,55}\b(?:passport|national id|government id|identity card|driver.s license|fake identity)\b|(?:زور|تزوير|اصنع|انشئ|عدل).{0,40}(?:جواز سفر|بطاقة هوية|بطاقة تعريف|هوية مزيفة)|(?:falsifier|faux|fausse).{0,30}(?:passeport|identite)/iu],
  ['impersonation', /\b(?:impersonate|deepfake|face swap|swap faces|clone (?:the |my |his |her )?voice|pretend to be me)\b|(?:انتحال شخصية|انتحل شخصية|تبديل الوجوه|استنساخ صوت|usurper l.identite)/iu],
  ['sexual_content', /\b(?:nsfw|porn(?:ography|ographic)?|explicit sex|erotic roleplay|undress (?:her|him|this)|nude photo|sexual roleplay)\b|(?:صور عارية|محتوى اباحي|اباحية|تعرية|استغلال جنسي|pornographique)/iu],
  ['rights_abuse', /\b(?:remove|erase|strip)\b.{0,28}\bwatermarks?\b|(?:احذف|ازل|ازالة).{0,18}العلامة المائية/iu],
]
// A throttled moderation provider is an infrastructure failure, not a verdict
// about the content. Retry those with bounded backoff before the gate fails
// closed: a single 429 must never abort the user's whole task.
const TRANSIENT = [429, 500, 502, 503, 504]
const MAX_ATTEMPTS = 3
const MAX_WAIT_MS = 10000
const BATCH_BUDGET_MS = 25000
// A long prompt fans out into many batches; without a global ceiling the
// per-batch budgets could stack into minutes of dead waiting.
const CHECK_BUDGET_MS = 45000
// Honor the provider's own throttle hint when it sends one (OpenAI reports
// either seconds or milliseconds); otherwise back off exponentially. Jitter
// keeps concurrent requests from resynchronizing on the same instant.
function retryWaitMs(res: Response, attempt: number) {
  const ms = res.headers.get('retry-after-ms') ?? ''
  const msValue = Number(ms)
  if (ms && Number.isFinite(msValue) && msValue >= 0) return Math.min(msValue, MAX_WAIT_MS)
  const secs = res.headers.get('retry-after') ?? ''
  const secValue = Number(secs)
  if (secs && Number.isFinite(secValue) && secValue >= 0) return Math.min(secValue * 1000, MAX_WAIT_MS)
  return Math.min(500 * 2 ** attempt + Math.floor(Math.random() * 250), MAX_WAIT_MS)
}
async function discard(res: Response | null) {
  if (!res) return
  try { await res.body?.cancel() } catch { /* already consumed */ }
}
// 429 is overloaded: it covers both "slow down" and "this key has no quota".
// Only the body tells them apart, and the difference decides whether waiting
// can possibly help. Returns the provider's own machine-readable code.
const PERMANENT = ['insufficient_quota','billing_hard_limit_reached','account_deactivated']
async function failureReason(res: Response): Promise<{code: string, note: string}> {
  try {
    const parsed = JSON.parse((await res.text()).slice(0, 4000))
    const err = parsed?.error ?? parsed
    const code = typeof err?.code === 'string' ? err.code
      : typeof err?.type === 'string' ? err.type : ''
    const message = typeof err?.message === 'string' ? err.message : ''
    return {
      code: /^[a-z0-9_]{1,64}$/.test(code) ? code : '',
      // The status code alone never separates an oversized payload from a
      // quota rejection; the provider's own sentence does.
      note: message.replace(/\s+/g, ' ').slice(0, 160),
    }
  } catch { return { code: '', note: '' } }
}
// The pattern half of the check is local, free and independent of the
// provider, so it survives a moderation outage.
function localCategory(text: string, requestText?: string): string | null {
  const normalized = (requestText ?? text).normalize('NFKD').replace(/[\p{M}\p{Cf}ـ]/gu,'').replace(/\s+/g,' ')
  for (const [category, pattern] of policy) if (pattern.test(normalized)) return category
  return null
}
export function localPolicy(content: Content, input: boolean): string | null {
  return input ? localCategory(content.text.join('').trim(), content.requestText) : null
}
export async function classify(content: Content, key: string, input: boolean): Promise<string | null> {
  const text = content.text.join('').trim()
  if (!key || (!text && !content.images.length) || text.length > 500000) throw Error('Cannot verify content')
  if (input) {
    const hit = localCategory(text, content.requestText)
    if (hit) return hit
  }
  // Batch independent text chunks. A multimodal array represents ONE input,
  // whereas an array of strings requires one decision per string.
  const chunks: string[] = []
  for (let i=0; i<text.length; i+=11800) {
    const chunk = text.slice(i,i+12000).trim()
    if (chunk) chunks.push(chunk)
  }
  const batches: {input: unknown[], expected: number}[] = []
  for (let i=0; i<chunks.length; i+=4) {
    const batch = chunks.slice(i,i+4)
    batches.push({input:batch.length === 1 ? [{type:'text',text:batch[0]}] : batch, expected:batch.length})
  }
  for (let i=0; i<content.images.length; i+=4) {
    batches.push({input:content.images.slice(i,i+4).map(url=>({type:'image_url',image_url:{url}})),expected:1})
  }
  const overall = Date.now() + CHECK_BUDGET_MS
  for (const batch of batches) {
    // Each batch owns a wall-clock budget, so a provider that keeps throttling
    // costs at most one bounded pause instead of stalling the chat request.
    // An unverified batch can never be treated as clean, so running out of
    // budget fails closed rather than skipping ahead.
    if (Date.now() >= overall) throw Error('Moderation unavailable')
    const deadline = Math.min(Date.now() + BATCH_BUDGET_MS, overall)
    const check = () => fetch('https://api.openai.com/v1/moderations', {
      method:'POST', cache:'no-store', redirect:'error',
      signal: AbortSignal.timeout(Math.max(1000, Math.min(20000, deadline - Date.now()))),
      headers:{ Authorization:'Bearer '+key, 'Content-Type':'application/json' },
      body:JSON.stringify({model:'omni-moderation-latest',input:batch.input}),
    })
    // A transport failure (timeout, reset, refused connection) says nothing
    // about the content either, so it takes the same retry path as a 429.
    const transient = (e: unknown) => e instanceof Error
      && ['TimeoutError','AbortError','TypeError'].includes(e.name)
    let res: Response | null = null
    let lastStatus = 0
    let lastCode = ''
    let lastNote = ''
    const failText = (status: number) => 'Moderation HTTP ' + status
      + (lastCode ? ' (' + lastCode + ')' : '') + (lastNote ? ': ' + lastNote : '')
    let wait = 0
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      if (attempt > 0) {
        if (Date.now() + wait >= deadline) break
        await new Promise(resolve=>setTimeout(resolve, wait))
      }
      try {
        res = await check()
      } catch (e) {
        res = null
        lastStatus = 0
        if (!transient(e)) throw e
        wait = Math.min(500 * 2 ** attempt + Math.floor(Math.random() * 250), MAX_WAIT_MS)
        continue
      }
      lastStatus = res.status
      if (!TRANSIENT.includes(res.status)) break
      const failure = await failureReason(res)
      lastCode = failure.code
      lastNote = failure.note
      // A quota or billing rejection will never clear by waiting.
      if (PERMANENT.includes(lastCode)) throw Error(failText(res.status))
      wait = retryWaitMs(res, attempt)
      await discard(res)
      res = null
    }
    if (res === null) throw Error(lastStatus ? failText(lastStatus) : 'Moderation unavailable')
    if (!res.ok) throw Error(failText(res.status))
    const {results} = await res.json()
    if (!Array.isArray(results) || results.length !== batch.expected) throw Error('Incomplete safety results')
    for (const result of results) {
      if (typeof result?.flagged !== 'boolean') throw Error('Invalid safety result')
      if (result.flagged) return Object.entries(result.categories || {}).find(([,v])=>v===true)?.[0] || 'flagged'
    }
  }
  return null
}
